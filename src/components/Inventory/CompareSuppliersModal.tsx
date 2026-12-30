"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { TModal } from "@/components/ui/TModal";
import SkeletonCard from "@/components/ui/SkeletonCard";
import { useTabsPill } from "@/lib/useTabsPill";
import { formatRupees } from "@/lib/pricing";
import { useCompareSuppliersQuery, type ComparisonOption } from "@/redux/slices/supplierApiSlice";
import type { InventoryItemApi } from "@/redux/slices/inventoryApiSlice";
import { deliveryTime, sameProduct, sameUnit } from "./catalogMatch";

interface Props {
  item: InventoryItemApi | null;
  onClose: () => void;
  onOrder: (option: ComparisonOption) => void;
}

/** What marketplace suppliers charge for one stock item, next to what the restaurant pays now. */
export default function CompareSuppliersModal({ item, onClose, onOrder }: Props) {
  return (
    <TModal open={!!item} onClose={onClose} className="overflow-y-auto bg-black/40 p-4">
      {item && <CompareSuppliers item={item} onClose={onClose} onOrder={onOrder} />}
    </TModal>
  );
}

function CompareSuppliers({ item, onClose, onOrder }: Props & { item: InventoryItemApi }) {
  const [sort, setSort] = useState<"PRICE" | "DELIVERY">("PRICE");
  const barRef = useTabsPill(sort);
  const { data, isLoading, isError, refetch } = useCompareSuppliersQuery({
    itemName: item.name,
    category: item.category,
    currentUnitCostPaise: item.unitCostPaise,
    unit: item.unit,
  });

  // The server also returns everything else in the category, so keep the same product apart
  const [same, similar] = useMemo(() => {
    const list = [...(data?.allOptions ?? [])].sort((a, b) =>
      sort === "PRICE" ? a.pricePaise - b.pricePaise : a.leadTimeHours - b.leadTimeHours
    );
    return [list.filter((o) => sameProduct(o.name, item.name)), list.filter((o) => !sameProduct(o.name, item.name))];
  }, [data, sort, item.name]);

  const row = (o: ComparisonOption, isSame: boolean) => {
    const diffPaise = isSame && item.unitCostPaise > 0 && sameUnit(o.unit, item.unit) ? o.pricePaise - item.unitCostPaise : null;
    return (
      <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-6">
        <div className="min-w-0 flex-1 basis-52">
          <p className="truncate text-sm font-semibold text-slate-900">{o.supplierName}</p>
          <p className="text-xs text-slate-500">
            {o.name} · {deliveryTime(o.leadTimeHours)} · at least {o.minOrderQty} {o.unit}
            {!o.inStock && <span className="font-semibold text-amber-800"> · not in stock now</span>}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold tabular-nums text-slate-900">
            {formatRupees(o.pricePaise / 100)}
            <span className="font-normal text-slate-500"> / {o.unit}</span>
          </p>
          {diffPaise !== null && (
            <p className={`text-xs tabular-nums ${diffPaise < 0 ? "font-semibold text-emerald-700" : "text-slate-500"}`}>
              {diffPaise === 0 ? "Same as you pay" : `${formatRupees(Math.abs(diffPaise) / 100)} ${diffPaise < 0 ? "less" : "more"}`}
            </p>
          )}
        </div>
        <button
          onClick={() => onOrder(o)}
          aria-label={`Order ${o.name} from ${o.supplierName}`}
          className="h-9 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
        >
          Order
        </button>
      </li>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-title"
      className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
        <div>
          <h2 id="compare-title" className="text-lg font-semibold tracking-tight text-slate-900">Compare prices for {item.name}</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {item.unitCostPaise > 0 ? `You pay ${formatRupees(item.unitCostPaise / 100)} per ${item.unit} now.` : "You haven't set what you pay for this yet."}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5" role="status" aria-label="Loading supplier prices">
          <SkeletonCard className="h-20" />
          <SkeletonCard className="h-20" />
        </div>
      ) : isError ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">Couldn&apos;t load supplier prices</p>
          <button onClick={() => refetch()} className="mt-2 text-sm font-semibold text-[#D3232A] hover:underline">Try again</button>
        </div>
      ) : (
        <div className="overflow-y-auto">
          {same.length > 0 ? (
            <>
              {same.length > 1 && (
                <div className="px-4 pt-4 sm:px-6">
                  <div ref={barRef} role="group" aria-label="Sort suppliers" className="relative inline-flex rounded-xl bg-slate-100 p-1">
                    <span className="t-tabs-pill shadow-2xs" aria-hidden="true" />
                    {([["PRICE", "Cheapest first"], ["DELIVERY", "Fastest first"]] as const).map(([key, label]) => (
                      <button
                        key={key}
                        aria-pressed={sort === key}
                        onClick={() => setSort(key)}
                        className={`relative z-[1] h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${sort === key ? "text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <ul className="divide-y divide-slate-100">{same.map((o) => row(o, true))}</ul>
            </>
          ) : (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-slate-800">No marketplace supplier lists {item.name} yet</p>
              <Link href="/inventory/procurement?tab=marketplace" className="mt-2 inline-block text-sm font-semibold text-[#D3232A] hover:underline">
                Browse the marketplace
              </Link>
            </div>
          )}
          {similar.length > 0 && (
            <>
              <h3 className="border-y border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-500 sm:px-6">Similar products</h3>
              <ul className="divide-y divide-slate-100">{similar.map((o) => row(o, false))}</ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
