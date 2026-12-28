"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCircle2, Clock, Flame, RefreshCw, Volume2, VolumeX, WifiOff, XCircle, type LucideIcon } from "lucide-react";
import PageHeader from "@/components/common/PageHeader";
import SkeletonCard from "@/components/ui/SkeletonCard";
import { useGetKitchenTicketsQuery, useUpdateOrderStatusMutation } from "@/redux/slices/orderApiSlice";
import { useBranch } from "@/lib/BranchContext";
import { useSocket } from "@/lib/useSocket";
import { getKitchenModeCapabilities } from "@/lib/kitchenMode";
import { CANCEL_CHIME_MS, playCancelChime, playOrderBell, watchKitchenSound } from "@/lib/cancelChime";
import { cancellationMessage, isNewCancellation, speakKitchenAlert } from "@/lib/kitchenVoice";
import { CancelledItemsTray, CancelledOrdersTray, CANCEL_RETENTION_SECONDS } from "./CancellationAlerts";
import TicketCard, { useNow, waitingSince, type StageStatus, type Ticket, type TicketItem } from "./TicketCard";

const STAGES: {
  status: StageStatus;
  title: string;
  empty: string;
  button: string;
  buttonClass: string;
  icon: LucideIcon;
  iconClass: string;
}[] = [
  {
    status: "SENT_TO_KITCHEN",
    title: "New orders",
    empty: "No new orders",
    button: "Start prep",
    buttonClass: "bg-[#1B2A4A] hover:bg-black text-white",
    icon: Clock,
    iconClass: "border-slate-200 bg-white text-slate-800",
  },
  {
    status: "PREPARING",
    title: "Preparing",
    empty: "Nothing being prepared",
    button: "Mark ready",
    buttonClass: "bg-amber-400 hover:bg-amber-500 text-[#1B2A4A]",
    icon: Flame,
    iconClass: "border-amber-300 bg-amber-50 text-amber-800",
  },
  {
    status: "READY",
    title: "Ready",
    empty: "Nothing waiting for pickup",
    button: "Mark served",
    buttonClass: "bg-emerald-700 hover:bg-emerald-800 text-white",
    icon: CheckCircle2,
    iconClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
];

// Live updates bring orders in at once. The board also checks by itself, in case one was missed.
const CHECK_EVERY_MS = 60_000;
const CHECK_EVERY_WHEN_OFFLINE_MS = 10_000;
const NO_TICKETS: Ticket[] = [];

/* ── Cancellations: whole orders, and dishes taken off an order that is still running ── */

const isRecent = (at: string, now: number) => now - new Date(at).getTime() < CANCEL_RETENTION_SECONDS * 1000;
const cancelledOrders = (tickets: Ticket[]) =>
  tickets.filter((t) => t.status === "CANCELLED").map((ticket) => ({ ticket, at: ticket.updatedAt || ticket.createdAt }));
const cancelledDishes = (tickets: Ticket[]) =>
  tickets
    .filter((t) => t.status !== "CANCELLED")
    .flatMap((ticket) =>
      ticket.items.flatMap((item) => {
        if (!item.cancelledAt || !item.cancelledQuantity) return [];
        // Fully removed: only alert if it was still in the kitchen; partly removed: the rest is still cooking
        const isFullyRemoved = item.status === "CANCELLED";
        const stage = isFullyRemoved ? item.cancelledFromStatus : item.status;
        if (!STAGES.some((s) => s.status === stage)) return [];
        return [{ key: `${item.id}:${item.cancelledAt}`, at: item.cancelledAt, ticket, item, isFullyRemoved }];
      })
    );

// Acknowledged cancel alerts, kept in localStorage: { [orderId or itemKey]: acknowledgedAt }.
// Alerts only live 3 minutes, so entries older than an hour are dropped to keep this small.
const ACK_STORAGE_KEY = "kds:acknowledgedCancels";
const ACK_KEEP_MS = 60 * 60 * 1000;

function readAcknowledged(): Record<string, number> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ACK_STORAGE_KEY) || "{}");
    const cutoff = Date.now() - ACK_KEEP_MS;
    return Object.fromEntries(Object.entries(parsed as Record<string, number>).filter(([, at]) => at > cutoff));
  } catch {
    return {};
  }
}

function CancelAlerts({ tickets }: { tickets: Ticket[] }) {
  const now = useNow();
  // Saved in the browser so they stay acknowledged after a refresh or a visit to another page
  const [acknowledged, setAcknowledged] = useState(readAcknowledged);
  const acknowledge = (id: string) => {
    const next = { ...readAcknowledged(), [id]: Date.now() };
    setAcknowledged((prev) => ({ ...prev, ...next }));
    try {
      window.localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked (private mode): the alert is still cleared for this session
    }
  };

  const remaining = (at: string) => Math.max(0, CANCEL_RETENTION_SECONDS - Math.floor((now - new Date(at).getTime()) / 1000));
  const orders = cancelledOrders(tickets).filter(({ ticket, at }) => isRecent(at, now) && !acknowledged[ticket.id]);
  const dishes = cancelledDishes(tickets).filter(({ key, at }) => isRecent(at, now) && !acknowledged[key]);

  if (orders.length === 0 && dishes.length === 0) return null;
  return (
    // Side by side when there is room, so the orders below stay in view
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-4">
      {orders.length > 0 && (
        <CancelledOrdersTray
          onAcknowledge={acknowledge}
          entries={orders.map(({ ticket, at }) => ({
            ticket,
            // Items removed before the order was cancelled were already alerted on their own
            items: ticket.items.filter((item) => item.status !== "CANCELLED"),
            remainingSeconds: remaining(at),
          }))}
        />
      )}
      {dishes.length > 0 && (
        <CancelledItemsTray onAcknowledge={acknowledge} entries={dishes.map((d) => ({ ...d, remainingSeconds: remaining(d.at) }))} />
      )}
    </div>
  );
}

/** Rings once for new dishes and speaks each new cancellation, by comparing each list with the one before it. */
function useKitchenAlerts(tickets: Ticket[] | undefined) {
  const waiting = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!tickets) {
      waiting.current = null; // another outlet: its first list is not "new"
      return;
    }
    const before = waiting.current;
    waiting.current = new Set(tickets.flatMap((t) => t.items.filter((i) => i.status === "SENT_TO_KITCHEN" && t.status !== "CANCELLED").map((i) => i.id)));

    const now = Date.now();
    const cancellations = [
      ...cancelledOrders(tickets).map(({ ticket, at }) => ({ at, orderId: ticket.id, order: ticket })),
      ...cancelledDishes(tickets).map(({ ticket, item, at }) => ({ at, orderId: ticket.id, order: ticket, itemCancelled: true, cancelledItemId: item.id })),
    ].filter((c) => isNewCancellation(c) && isRecent(c.at, now));
    if (!before) return; // just opened: what is already on the screen stays silent

    if (cancellations.length > 0) ringCancel(cancellations.map(cancellationMessage));
    // Let a "stop preparing" message finish first
    if ([...waiting.current].some((id) => !before.has(id))) setTimeout(playOrderBell, cancellations.length > 0 ? 6000 : 0);
  }, [tickets]);
}

function ringCancel(messages: string[]) {
  messages.forEach((message) => speakKitchenAlert(message, CANCEL_CHIME_MS));
  // Synthesized soft falling chime; the MP3 is only a fallback when Web Audio is unavailable
  if (!playCancelChime()) new Audio("/sounds/cancel-bell.mp3").play().catch(() => {});
}

/** Stops a tablet from going to sleep while this page is open. */
function useKeepScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock?.request("screen");
        if (closed) lock?.release();
      } catch {
        // Low battery or an older browser: the tablet's own sleep setting applies
      }
    };
    request();
    // The browser lets go whenever another tab or app is opened
    document.addEventListener("visibilitychange", request);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", request);
      lock?.release().catch(() => {});
    };
  }, []);
}

function SoundTests() {
  const [open, setOpen] = useState(false);
  const itemClass = "flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100";
  return (
    <div
      className="relative"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={headerButton}>
        <Volume2 className="h-4 w-4" aria-hidden="true" />
        Test sound
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-56 sm:left-auto sm:right-0 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          <button type="button" onClick={playOrderBell} className={itemClass}>
            <Bell className="h-4 w-4 text-amber-600" aria-hidden="true" /> New order bell
          </button>
          <button type="button" onClick={() => ringCancel(["Test alert. Order cancelled. Stop preparing."])} className={itemClass}>
            <XCircle className="h-4 w-4 text-red-600" aria-hidden="true" /> Cancelled order alert
          </button>
        </div>
      )}
    </div>
  );
}

const headerButton =
  "flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

export default function KitchenDispatchBoardComponent() {
  const { activeBranch } = useBranch();
  const currentOutletId = activeBranch?.id && activeBranch.id !== "all" ? activeBranch.id : null;
  const { isKotOnly } = getKitchenModeCapabilities((activeBranch as { kitchenMode?: string } | null)?.kitchenMode);

  const [liveUpdatesOff, setLiveUpdatesOff] = useState(false);
  const { data, error, refetch, isFetching, fulfilledTimeStamp } = useGetKitchenTicketsQuery(undefined, {
    pollingInterval: liveUpdatesOff ? CHECK_EVERY_WHEN_OFFLINE_MS : CHECK_EVERY_MS,
    refetchOnMountOrArgChange: true,
  });
  const loaded = data as unknown as Ticket[] | undefined;
  const tickets = loaded ?? NO_TICKETS;
  const [updateStatus] = useUpdateOrderStatusMutation();

  const { isConnected } = useSocket(currentOutletId, {
    // After a reconnect, reload tickets so orders placed while disconnected aren't missed
    onConnect: () => refetch(),
    onKDSUpdate: () => refetch(),
  });
  useEffect(() => {
    if (isConnected) return;
    const timer = setTimeout(() => setLiveUpdatesOff(true), 5000); // a quick reconnect needs no warning
    return () => {
      clearTimeout(timer);
      setLiveUpdatesOff(false);
    };
  }, [isConnected]);

  useKitchenAlerts(loaded);
  useKeepScreenOn();
  const [soundBlocked, setSoundBlocked] = useState(false);
  useEffect(() => watchKitchenSound(setSoundBlocked), []);

  // Cards whose button was tapped, until the board shows the result
  const [moving, setMoving] = useState<string[]>([]);
  const moveTicket = useCallback(
    async (ticket: Ticket, stage: StageStatus) => {
      const key = `${ticket.id}:${stage}`;
      setMoving((prev) => [...prev, key]);
      try {
        await updateStatus({
          id: ticket.id,
          status: stage === "SENT_TO_KITCHEN" ? "PREPARING" : stage === "PREPARING" ? "READY" : ticket.appOrder ? "DISPATCHED" : "SERVED",
        }).unwrap();
        await refetch();
      } catch {
        // The error message is already shown by rtkQueryToastMiddleware
      } finally {
        setMoving((prev) => prev.filter((k) => k !== key));
      }
    },
    [updateStatus, refetch]
  );

  // A ticket appears in every column that has some of its dishes; longest wait first
  const columns = useMemo(
    () =>
      STAGES.map((stage) => ({
        ...stage,
        cards: tickets
          .filter((t) => t.status !== "CANCELLED" && t.status !== "COMPLETED")
          .map((ticket) => ({ ticket, items: ticket.items.filter((i: TicketItem) => i.status === stage.status) }))
          .filter(({ items }) => items.length > 0)
          .sort((a, b) => new Date(waitingSince(a.ticket, a.items)).getTime() - new Date(waitingSince(b.ticket, b.items)).getTime()),
      })),
    [tickets]
  );

  const lastChecked = fulfilledTimeStamp && new Date(fulfilledTimeStamp).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className="mx-auto max-w-[1900px] space-y-4 text-[#1B2A4A]">
      <PageHeader
        title="Kitchen Dispatch"
        className="py-3"
        actions={
          <>
            <SoundTests />
            <button type="button" onClick={() => refetch()} className={headerButton}>
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
          </>
        }
      />

      {error ? (
        <div role="alert" className="flex items-center gap-3 rounded-xl bg-red-700 px-4 py-3 text-base font-semibold text-white">
          <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          Not connected. New orders may be missing.{lastChecked && ` Last updated at ${lastChecked}.`}
        </div>
      ) : (
        liveUpdatesOff && (
          <div role="status" className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-100 px-4 py-3 text-base font-semibold text-amber-950">
            <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
            Live updates are off. Checking for new orders every 10 seconds.
          </div>
        )
      )}

      {soundBlocked && (
        <button
          type="button"
          onClick={playOrderBell}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl bg-[#1B2A4A] px-4 py-3 text-left text-base font-semibold text-white hover:bg-black"
        >
          <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
          Sound is off. Tap here to hear new orders.
        </button>
      )}

      {isKotOnly && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          This outlet cooks from printed slips. You can still follow its orders here.
        </p>
      )}

      <CancelAlerts tickets={tickets} />

      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3">
        {columns.map(({ icon: Icon, ...col }) => (
          <section key={col.status} aria-label={col.title} className="flex min-w-0 flex-col rounded-xl border border-slate-300 bg-slate-200 px-3 pb-3 md:min-h-[60vh]">
            {/* Stays in view, so the counts can be read however long the column is. The offsets undo <main>'s padding. */}
            <div className="sticky -top-4 z-10 -mx-3 sm:-top-6 lg:-top-8 flex items-center justify-between rounded-t-xl border-b border-slate-300 bg-slate-200 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className={`rounded-lg border p-1.5 ${col.iconClass}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-bold text-[#1B2A4A]">{col.title}</h2>
              </div>
              <span className="min-w-8 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-center text-base font-bold tabular-nums">{col.cards.length}</span>
            </div>

            <div className="flex-1 space-y-3 pt-3">
              {!loaded && !error ? (
                <>
                  <SkeletonCard className="h-48" />
                  <SkeletonCard className="h-48" />
                </>
              ) : col.cards.length === 0 ? (
                <p className="py-10 text-center text-base text-slate-600">{loaded ? col.empty : "Orders couldn't be loaded"}</p>
              ) : (
                col.cards.map(({ ticket, items }) => (
                  <TicketCard
                    key={ticket.id}
                    ticket={ticket}
                    items={items}
                    stage={col.status}
                    buttonLabel={col.status === "READY" && ticket.appOrder ? "Given to rider" : col.button}
                    buttonClass={col.buttonClass}
                    busy={moving.includes(`${ticket.id}:${col.status}`)}
                    showOutlet={!currentOutletId}
                    onMove={moveTicket}
                  />
                ))
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
