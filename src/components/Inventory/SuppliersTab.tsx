"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import Skeleton from "react-loading-skeleton";
import { useTabsPill } from "@/lib/useTabsPill";
import type { PurchaseOrderApi, SupplierApi } from "@/redux/slices/procurementApiSlice";
import Pager from "./Pager";

/** How a supplier hears about an order: in their own Alayn login, or you ring them */
export const howTheyOrder = (s: Pick<SupplierApi, "type">) =>
  s.type === "ONLINE" ? "Gets orders in Alayn" : "Order by phone";

const PAGE_SIZE = 10;
const COLS = "@3xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_6rem_11rem]";

interface Props {
  suppliers: SupplierApi[];
  orders: PurchaseOrderApi[];
  loading: boolean;
  isAllOutlets: boolean;
  onView: (s: SupplierApi) => void;
  onOrder: (s: SupplierApi) => void;
  onAdd: () => void;
}

export default function SuppliersTab({ suppliers, orders, loading, isAllOutlets, onView, onOrder, onAdd }: Props) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"ALL" | "ONLINE" | "OFFLINE">("ALL");
  const [category, setCategory] = useState("ALL");
  const [wantedPage, setPage] = useState(1);
  const barRef = useTabsPill(type);

  const categories = useMemo(
    () => Array.from(new Set(suppliers.map((s) => s.category?.trim()).filter((c): c is string => !!c))).sort(),
    [suppliers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        (type === "ALL" || (s.type || "OFFLINE") === type) &&
        (category === "ALL" || s.category?.trim() === category) &&
        (!q || [s.name, s.contactPerson, s.phone, s.email, s.user?.name, s.user?.email].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [suppliers, search, type, category]);

  const page = Math.min(wantedPage, Math.ceil(filtered.length / PAGE_SIZE) || 1);
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Search suppliers"
            placeholder="Search by name, contact or phone"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div ref={barRef} role="group" aria-label="How they take orders" className="relative flex rounded-xl bg-slate-100 p-1">
            <span className="t-tabs-pill shadow-2xs" aria-hidden="true" />
            {([["ALL", "All"], ["ONLINE", "In Alayn"], ["OFFLINE", "By phone"]] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={type === key}
                onClick={() => {
                  setType(key);
                  setPage(1);
                }}
                className={`relative z-[1] h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  type === key ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {categories.length > 1 && (
            <select
              aria-label="Category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="ALL">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="@container overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="p-5">
            <Skeleton count={6} height={44} borderRadius={8} className="mb-2" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <p className="text-sm font-semibold text-slate-800">{suppliers.length === 0 ? "No suppliers yet" : "No suppliers match"}</p>
            <p className="mt-1 text-sm text-slate-500">
              {suppliers.length === 0 ? "Add the people you buy from, then order from them here." : "Try another name or clear the filters."}
            </p>
            <button
              onClick={() => {
                if (suppliers.length === 0) return onAdd();
                setSearch("");
                setType("ALL");
                setCategory("ALL");
              }}
              className="mt-3 text-sm font-semibold text-[#D3232A] hover:underline"
            >
              {suppliers.length === 0 ? "Add your first supplier" : "Clear filters"}
            </button>
          </div>
        ) : (
          <>
            <div className={`hidden gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-500 @3xl:grid ${COLS}`} aria-hidden="true">
              <span>Supplier</span>
              <span>Contact</span>
              <span className="text-right">Orders</span>
              <span />
            </div>
            <ul className="divide-y divide-slate-100">
              {shown.map((s) => {
                const count = orders.filter((po) => po.supplierId === s.id || po.actualSupplier?.id === s.id).length;
                return (
                  <li key={s.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5 ${COLS}`}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{s.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {[s.category, howTheyOrder(s), isAllOutlets && s.outlet?.name].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="order-3 min-w-0 @3xl:order-none">
                      <p className="truncate text-sm text-slate-700">{s.contactPerson}</p>
                      <a href={`tel:${s.phone}`} className="text-xs tabular-nums text-slate-500 hover:text-slate-900 hover:underline">{s.phone}</a>
                    </div>
                    <p className="text-right text-sm tabular-nums text-slate-700">
                      {count}
                      <span className="text-slate-500 @3xl:sr-only"> {count === 1 ? "order" : "orders"}</span>
                    </p>
                    <div className="order-4 flex justify-end gap-2 @3xl:order-none">
                      <button
                        onClick={() => onView(s)}
                        aria-label={`Details of ${s.name}`}
                        className="h-9 rounded-lg px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => onOrder(s)}
                        aria-label={`Order from ${s.name}`}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                      >
                        Order
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pager page={page} pageSize={PAGE_SIZE} total={filtered.length} noun="suppliers" onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
