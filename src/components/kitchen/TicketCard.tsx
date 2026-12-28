"use client";

import { memo, useEffect, useState } from "react";
import { ArrowRight, Clock } from "lucide-react";
import type { Order } from "@/redux/slices/orderApiSlice";
import { appOrderLabel, riderText, type AppOrderInfo } from "@/lib/appOrder";
import { shortOrderNo } from "./CancellationAlerts";

export interface TicketItem {
  id: string;
  quantity: number;
  status: Order["status"];
  kotNo?: number;
  createdAt?: string;
  notes?: string | null;
  modifiers?: { name?: string; title?: string; isVariant?: boolean }[];
  menuItem?: { name?: string; isVeg?: boolean; dietaryType?: "VEG" | "NON_VEG" | "VEGAN" } | null;
  menuItemName?: string;
  cancelledAt?: string | null;
  cancelledQuantity?: number;
  cancelledFromStatus?: Order["status"] | null;
}

export interface Ticket {
  id: string;
  status: Order["status"];
  orderNo?: string;
  tableNo?: string | null;
  orderSource?: Order["orderSource"];
  branchName?: string;
  createdAt: string;
  updatedAt?: string;
  appOrder?: AppOrderInfo | null;
  items: TicketItem[];
}

export type StageStatus = "SENT_TO_KITCHEN" | "PREPARING" | "READY";

// Minutes after which a waiting ticket turns amber, then red
const TICKET_WARN_MINUTES = 10;
const TICKET_LATE_MINUTES = 20;

/** The current time, updated every second. Use it in small components: only they redraw. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** How long it has been waiting: "04:32", or "1h 05m" past an hour. Turns amber, then red. */
function WaitTimer({ since, small }: { since: string; small?: boolean }) {
  const seconds = Math.max(0, Math.floor((useNow() - new Date(since).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  const label = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m` : `${pad(minutes)}:${pad(seconds % 60)}`;
  const tone =
    minutes >= TICKET_LATE_MINUTES
      ? "bg-red-600 text-white border-red-700"
      : minutes >= TICKET_WARN_MINUTES
      ? "bg-amber-100 text-amber-900 border-amber-300"
      : "bg-emerald-50 text-emerald-800 border-emerald-200";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border font-bold tabular-nums ${tone} ${small ? "px-2 py-0.5 text-sm" : "px-2.5 py-1 text-lg"}`}
      title={`Waiting ${minutes} min since it was sent to the kitchen`}
    >
      <Clock className={small ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
      {label}
    </span>
  );
}

/** The food mark printed on packs in India: green circle for veg, red triangle for non-veg */
function FoodMark({ nonVeg }: { nonVeg: boolean }) {
  const colour = nonVeg ? "#B91C1C" : "#047857";
  return (
    <svg viewBox="0 0 16 16" className="mt-1.5 h-4 w-4 shrink-0" role="img" aria-label={nonVeg ? "Non-veg" : "Veg"}>
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#fff" stroke={colour} strokeWidth="1.5" />
      {nonVeg ? <path d="M8 4.2 12 11.5H4Z" fill={colour} /> : <circle cx="8" cy="8" r="3.4" fill={colour} />}
    </svg>
  );
}

function Dish({ item }: { item: TicketItem }) {
  const type = item.menuItem?.dietaryType;
  const mods = Array.isArray(item.modifiers) ? item.modifiers : [];
  return (
    <li className="flex items-start gap-2.5">
      <span className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg bg-[#1B2A4A] px-1.5 text-lg font-bold leading-none text-white tabular-nums">
        {item.quantity}
      </span>
      <FoodMark nonVeg={type ? type === "NON_VEG" : item.menuItem?.isVeg === false} />
      <div className="min-w-0 flex-1">
        <p className="break-words pt-0.5 text-lg font-semibold leading-snug text-slate-900">{item.menuItem?.name || item.menuItemName || "Item"}</p>
        {mods.length > 0 && (
          <p className="text-base font-medium leading-snug text-slate-700">
            {mods.map((mod) => `${mod.isVariant ? "Size: " : ""}${mod.name || mod.title || "Extra"}`).join(" · ")}
          </p>
        )}
        {item.notes && (
          <p className="mt-1 break-words rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-base font-semibold leading-snug text-amber-950">
            <span className="sr-only">Note: </span>
            {item.notes}
          </p>
        )}
      </div>
    </li>
  );
}

const oldest = (items: TicketItem[], fallback: string) =>
  items.reduce((min, i) => (i.createdAt && i.createdAt < min ? i.createdAt : min), items[0]?.createdAt || fallback);

/** When the longest-waiting dish on this card reached the kitchen */
export const waitingSince = (ticket: Ticket, items: TicketItem[]) => oldest(items, ticket.createdAt);

interface TicketCardProps {
  ticket: Ticket;
  /** The ticket's dishes in this column. Its other dishes may be in another column. */
  items: TicketItem[];
  stage: StageStatus;
  buttonLabel: string;
  buttonClass: string;
  busy: boolean;
  showOutlet: boolean;
  onMove: (ticket: Ticket, stage: StageStatus) => void;
}

function TicketCard({ ticket, items, stage, buttonLabel, buttonClass, busy, showOutlet, onMove }: TicketCardProps) {
  const since = waitingSince(ticket, items);
  const kots = [...new Set(items.map((i) => i.kotNo || 1))].sort((a, b) => a - b);
  const place = ticket.appOrder
    ? appOrderLabel(ticket.appOrder)
    : ticket.tableNo
    ? `Table ${ticket.tableNo}`
    : ticket.orderSource === "DELIVERY"
    ? "Delivery"
    : "Counter";
  const details = [
    `Order ${shortOrderNo(ticket)}`,
    kots.length === 1 && kots[0] > 1 ? `KOT ${kots[0]}` : null,
    new Date(since).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    ticket.orderSource === "QR" ? "QR order" : null,
    showOutlet ? ticket.branchName : null,
  ].filter(Boolean);

  return (
    <article className="rounded-xl border border-slate-300 bg-white p-3.5 shadow-sm">
      <header className="border-b border-slate-200 pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <h3 className="min-w-0 break-words text-2xl font-bold leading-tight text-[#1B2A4A]">{place}</h3>
          <WaitTimer since={since} />
        </div>
        <p className="mt-0.5 text-sm text-slate-600 tabular-nums" title={ticket.orderNo}>
          {details.join(" · ")}
        </p>
        {ticket.appOrder?.rider && <p className="mt-1 text-base font-semibold text-emerald-800">{riderText(ticket.appOrder.rider)}</p>}
      </header>

      <div className="space-y-3 py-3">
        {kots.map((kot) => {
          const dishes = items.filter((i) => (i.kotNo || 1) === kot);
          return (
            <div key={kot} className="space-y-2">
              {/* Several KOTs on one card: each shows how long it has waited */}
              {kots.length > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-600">KOT {kot}</span>
                  <WaitTimer small since={oldest(dishes, ticket.createdAt)} />
                </div>
              )}
              <ul className="space-y-2">
                {dishes.map((item) => (
                  <Dish key={item.id} item={item} />
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onMove(ticket, stage)}
        disabled={busy}
        aria-label={`${buttonLabel}: ${place}`}
        className={`flex h-14 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 text-lg font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B2A4A] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${buttonClass}`}
      >
        {busy ? "Saving..." : buttonLabel}
        {!busy && <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />}
      </button>
    </article>
  );
}

export default memo(TicketCard);
