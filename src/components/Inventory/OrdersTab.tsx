"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import Skeleton from "react-loading-skeleton";
import { useTabsPill } from "@/lib/useTabsPill";
import { formatRupees } from "@/lib/pricing";
import { formatPONumber, matchesPONumber } from "@/lib/poNumber";
import type { PurchaseOrderApi } from "@/redux/slices/procurementApiSlice";
import Pager from "./Pager";

type Status = PurchaseOrderApi["status"];

const WAITING = "bg-slate-100 text-slate-700";
const PARTLY = "bg-amber-50 text-amber-800";
const PO_STATUS: Record<Status, { label: string; cls: string }> = {
  DRAFT: { label: "Draft", cls: WAITING },
  SENT: { label: "Ordered", cls: WAITING },
  PACKING: { label: "Being packed", cls: WAITING },
  DISPATCHED: { label: "On the way", cls: "bg-sky-50 text-sky-800" },
  PARTIALLY_DISPATCHED: { label: "Part on the way", cls: PARTLY },
  PARTIALLY_RECEIVED: { label: "Part received", cls: PARTLY },
  OUT_OF_STOCK: { label: "Supplier has none", cls: "bg-rose-50 text-rose-700" },
  RECEIVED: { label: "Received", cls: "bg-emerald-50 text-emerald-800" },
  CLOSED: { label: "Closed", cls: "text-slate-500" },
  CANCELLED: { label: "Cancelled", cls: "text-slate-500" },
};

export function OrderStatus({ status }: { status: Status }) {
  const { label, cls } = PO_STATUS[status] ?? { label: status, cls: WAITING };
  return <span className={`inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold ${cls}`}>{label}</span>;
}

/** Still expecting a delivery */
const isOpen = (po: PurchaseOrderApi) => po.status !== "RECEIVED" && po.status !== "CLOSED" && po.status !== "CANCELLED";

/** Once anything has arrived (accepted or damaged) the order can only be closed short, not cancelled */
const hasAnyDelivery = (po: PurchaseOrderApi) =>
  po.items?.some((i) => (i.receivedQuantity || 0) > 0 || (i.damagedQuantity || 0) > 0);

const PAGE_SIZE = 10;
const COLS = "@4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem_8.5rem_11rem]";

interface Props {
  orders: PurchaseOrderApi[];
  loading: boolean;
  isAllOutlets: boolean;
  canCancel: boolean;
  onReceive: (po: PurchaseOrderApi) => void;
  onStop: (po: PurchaseOrderApi, mode: "CANCEL" | "CLOSE") => void;
}

export default function OrdersTab({ orders, loading, isAllOutlets, canCancel, onReceive, onStop }: Props) {
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<"ALL" | "OPEN" | "DONE">("ALL");
  const [wantedPage, setPage] = useState(1);

  const open = useMemo(() => orders.filter(isOpen), [orders]);
  const barRef = useTabsPill(`${show},${open.length}`);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(
      (po) =>
        (show === "ALL" || isOpen(po) === (show === "OPEN")) &&
        (!q ||
          matchesPONumber(po, q) ||
          po.actualSupplier?.name.toLowerCase().includes(q) ||
          po.items?.some((i) => i.item?.name.toLowerCase().includes(q)))
    );
  }, [orders, search, show]);

  const page = Math.min(wantedPage, Math.ceil(filtered.length / PAGE_SIZE) || 1);
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const openPaise = open.reduce((sum, po) => sum + (po.totalAmountPaise || 0), 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Search orders"
            placeholder="Search by supplier, item or order number"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div ref={barRef} role="group" aria-label="Which orders" className="relative flex self-start rounded-xl bg-slate-100 p-1 sm:self-auto">
          <span className="t-tabs-pill shadow-2xs" aria-hidden="true" />
          {([["ALL", "All"], ["OPEN", `To receive (${open.length})`], ["DONE", "Finished"]] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={show === key}
              onClick={() => {
                setShow(key);
                setPage(1);
              }}
              className={`relative z-[1] h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                show === key ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="@container overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="p-5">
            <Skeleton count={6} height={44} borderRadius={8} className="mb-2" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {orders.length === 0 ? "No orders yet" : show === "OPEN" && !search ? "Nothing to receive" : "No orders match"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {orders.length === 0
                ? "When you order from a supplier it shows here, so you can check the delivery against it."
                : show === "OPEN" && !search
                ? "Every order has arrived or been closed."
                : "Try another supplier, item or order number."}
            </p>
          </div>
        ) : (
          <>
            {open.length > 0 && (
              <p className="border-b border-slate-100 px-4 py-3 text-sm text-slate-600 sm:px-5">
                Waiting for <span className="font-semibold text-slate-900">{open.length} {open.length === 1 ? "order" : "orders"}</span> worth{" "}
                <span className="font-semibold tabular-nums text-slate-900">{formatRupees(openPaise / 100)}</span>
              </p>
            )}
            <div className={`hidden gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-500 @4xl:grid ${COLS}`} aria-hidden="true">
              <span>Supplier</span>
              <span>Items</span>
              <span className="text-right">Total</span>
              <span>Status</span>
              <span />
            </div>
            <ul className="divide-y divide-slate-100">
              {shown.map((po) => {
                const names = po.items?.map((i) => i.item?.name || "Item") ?? [];
                const mode = hasAnyDelivery(po) ? "CLOSE" : "CANCEL";
                const supplier = po.actualSupplier?.name || "Supplier";
                return (
                  <li key={po.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5 ${COLS}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{supplier}</p>
                      <p className="truncate text-xs tabular-nums text-slate-500">
                        {/* On an order, `supplier` is the outlet that placed it */}
                        {[formatPONumber(po), isAllOutlets && (po.supplier?.name || po.outlet?.name)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="order-3 min-w-0 @4xl:order-none">
                      <p className="flex text-sm text-slate-700" title={names.join(", ")}>
                        <span className="truncate">{names.slice(0, 2).join(", ")}</span>
                        {names.length > 2 && <span className="shrink-0 whitespace-pre"> +{names.length - 2} more</span>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {po.createdAt && new Date(po.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                      </p>
                    </div>
                    <p className="text-right text-sm font-semibold tabular-nums text-slate-900">{formatRupees(po.totalAmountPaise / 100)}</p>
                    <div className="order-4 min-w-0 text-right @4xl:order-none @4xl:text-left">
                      <OrderStatus status={po.status} />
                      {po.closedReason && (
                        <p className="mt-0.5 truncate text-xs text-slate-500" title={po.closedReason}>{po.closedReason}</p>
                      )}
                    </div>
                    {isOpen(po) && (
                      <div className="order-5 col-span-2 flex justify-end gap-2 @4xl:order-none @4xl:col-span-1">
                        {canCancel && (
                          <button
                            onClick={() => onStop(po, mode)}
                            aria-label={`${mode === "CLOSE" ? "Close" : "Cancel"} order from ${supplier}`}
                            className="h-9 rounded-lg px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            {mode === "CLOSE" ? "Close" : "Cancel"}
                          </button>
                        )}
                        <button
                          onClick={() => onReceive(po)}
                          aria-label={`Receive order from ${supplier}`}
                          className="h-9 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
                        >
                          Receive
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} noun="orders" onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
