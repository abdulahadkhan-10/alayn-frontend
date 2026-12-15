"use client";

import React, { useEffect, useState } from "react";
import { BellRing, Minus, Plus } from "lucide-react";
import { useAppSelector } from "@/redux/store/hooks";
import { useBranch } from "@/lib/BranchContext";
import { APP_META } from "@/lib/appOrder";
import {
  useAcceptAppOrderMutation,
  useGetWaitingAppOrdersQuery,
  useRejectAppOrderMutation,
  WaitingAppOrder,
} from "@/redux/slices/orderApiSlice";

const ROLES = ["BUSINESS_OWNER", "MANAGER", "STAFF"];
const CHECK_EVERY_MS = 8_000;
const RING_EVERY_MS = 7_000;

// The only reasons Swiggy / Zomato accept, with Wera's numbers
const REJECT_REASONS = [
  { id: 1, label: "Item out of stock" },
  { id: 5, label: "Kitchen is full" },
  { id: 3, label: "Closing soon" },
  { id: 2, label: "No delivery boy" },
  { id: 4, label: "Address too far" },
];

function WaitingOrder({ order, secondsLeft, showOutlet }: { order: WaitingAppOrder; secondsLeft: number; showOutlet: boolean }) {
  const [accept, { isLoading: isAccepting }] = useAcceptAppOrderMutation();
  const [reject, { isLoading: isRejecting }] = useRejectAppOrderMutation();
  const [prepMinutes, setPrepMinutes] = useState(20);
  const [choosingReason, setChoosingReason] = useState(false);
  const busy = isAccepting || isRejecting;
  const app = APP_META[order.app].label;
  const timeUp = secondsLeft <= 0;

  return (
    <article className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-base font-bold text-[#1B2A4A]">
            <span aria-hidden className={`w-2.5 h-2.5 rounded-full shrink-0 ${APP_META[order.app].dot}`} />
            {app} order
          </p>
          <p className="text-xs text-slate-600 mt-0.5 break-all">
            {order.externalOrderId}
            {order.customerName ? ` · ${order.customerName}` : ""}
            {showOutlet ? ` · ${order.outletName}` : ""}
          </p>
        </div>
        {!timeUp && (
          <p className={`text-right text-xl font-bold tabular-nums leading-none ${secondsLeft <= 60 ? "text-rose-700" : "text-[#1B2A4A]"}`}>
            {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
            <span className="block text-[11px] font-medium text-slate-600 mt-1">left to answer</span>
          </p>
        )}
      </header>

      <ul className="text-sm text-slate-800 space-y-1">
        {order.items.map((item, i) => (
          <li key={i}>
            <span className="font-bold tabular-nums">{item.quantity} ×</span> {item.name}
            {item.options.length > 0 && <span className="text-slate-600"> ({item.options.join(", ")})</span>}
          </li>
        ))}
      </ul>
      {order.instructions && (
        <p className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{order.instructions}</p>
      )}
      <p className="text-sm font-semibold text-[#1B2A4A]">
        ₹{(order.totalPaise / 100).toFixed(2)} <span className="font-medium text-slate-600">· {order.cash ? "Cash on delivery" : "Paid online"}</span>
      </p>

      {choosingReason && !timeUp ? (
        <div key="reasons" className="mt-auto space-y-2">
          <p className="text-sm font-semibold text-[#1B2A4A]">Why are you rejecting it?</p>
          <div className="flex flex-wrap gap-2">
            {REJECT_REASONS.map((reason) => (
              <button
                key={reason.id}
                type="button"
                disabled={busy}
                onClick={() => reject({ id: order.id, reasonId: reason.id })}
                className="h-10 px-3 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-sm font-semibold transition cursor-pointer disabled:opacity-60"
              >
                {reason.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setChoosingReason(false)}
              className="h-10 px-3 rounded-lg text-slate-700 hover:bg-slate-100 text-sm font-semibold transition cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      ) : (
        <div key="answer" className="mt-auto space-y-3">
          {timeUp ? (
            <p className="text-sm text-slate-700">
              The 3 minutes are over, so {app} treats this order as accepted. Start cooking it.
            </p>
          ) : (
            <div className="flex items-center justify-between gap-2 text-sm text-slate-700">
              <span>Food ready in</span>
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="5 minutes less"
                  disabled={prepMinutes <= 5}
                  onClick={() => setPrepMinutes((m) => m - 5)}
                  className="h-10 w-10 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-16 text-center font-bold text-[#1B2A4A] tabular-nums">{prepMinutes} min</span>
                <button
                  type="button"
                  aria-label="5 minutes more"
                  disabled={prepMinutes >= 120}
                  onClick={() => setPrepMinutes((m) => m + 5)}
                  className="h-10 w-10 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </span>
            </div>
          )}
          <div className="flex gap-2">
            {!timeUp && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setChoosingReason(true)}
                className="h-11 px-4 rounded-xl border border-rose-200 text-rose-800 hover:bg-rose-50 text-sm font-bold transition cursor-pointer disabled:opacity-60"
              >
                Reject
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => accept({ id: order.id, prepMinutes })}
              className="h-11 flex-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition cursor-pointer disabled:opacity-60"
            >
              {isAccepting ? "Sending…" : timeUp ? "Start cooking" : "Accept"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

/**
 * Swiggy / Zomato orders waiting for an answer. Shown above every page, because there are only
 * 3 minutes to answer and the cashier may be anywhere in Alayn. Rings until each one is answered.
 */
export default function AppOrderAlerts() {
  const role = useAppSelector((state) => state.auth.user?.role);
  const { activeBranch } = useBranch();
  const outletId = activeBranch?.id;
  const [linked, setLinked] = useState(false);
  const { data, fulfilledTimeStamp } = useGetWaitingAppOrdersQuery(outletId!, {
    skip: !outletId || !ROLES.includes(role ?? ""),
    // Outlets that don't sell on the apps ask once and never again
    pollingInterval: linked ? CHECK_EVERY_MS : 0,
    refetchOnReconnect: true,
  });
  if (data && data.linked !== linked) setLinked(data.linked);

  const orders = data?.orders ?? [];
  const isRinging = orders.length > 0;

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isRinging) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRinging]);

  useEffect(() => {
    if (!isRinging) return;
    const bell = new Audio("/sounds/order-bell.mp3");
    const ring = () => {
      bell.currentTime = 0;
      bell.play().catch(() => {}); // browsers stay silent until the page has been clicked once
    };
    ring();
    const timer = setInterval(ring, RING_EVERY_MS);
    return () => {
      clearInterval(timer);
      bell.pause();
    };
  }, [isRinging]);

  if (!isRinging) return null;
  const secondsSinceLoad = Math.max(0, Math.floor((now - (fulfilledTimeStamp ?? now)) / 1000));

  return (
    <section role="alert" className="shrink-0 max-h-[60vh] overflow-y-auto bg-amber-50 border-b border-amber-200 p-4 sm:px-6 lg:px-8">
      <h2 className="flex items-center gap-2 text-sm font-bold text-[#1B2A4A] mb-3">
        <BellRing className="w-4 h-4 text-amber-700" />
        {orders.length === 1 ? "1 new order is waiting for you" : `${orders.length} new orders are waiting for you`}
      </h2>
      <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))]">
        {orders.map((order) => (
          <WaitingOrder
            key={order.id}
            order={order}
            secondsLeft={Math.max(0, order.secondsLeft - secondsSinceLoad)}
            showOutlet={outletId === "all"}
          />
        ))}
      </div>
    </section>
  );
}
