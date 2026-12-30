"use client";

import { useState } from "react";
import type { InventoryItemApi } from "@/redux/slices/inventoryApiSlice";
import Pager from "./Pager";

interface Props {
  items: InventoryItemApi[];
  onAdjust: (item: InventoryItemApi) => void;
  onCompareSuppliers: (item: InventoryItemApi) => void;
  isAllOutlets: boolean;
  /** False when the outlet has no stock items at all, not just none matching the filters */
  hasItems: boolean;
  onClearFilters: () => void;
  onAdd: () => void;
}

const PAGE_SIZE = 25;
const COLS = "@3xl:grid-cols-[minmax(0,1fr)_8rem_8rem_14rem]";
const BTN =
  "h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors";

export default function InventoryItemTable({ items, onAdjust, onCompareSuppliers, isAllOutlets, hasItems, onClearFilters, onAdd }: Props) {
  const [wantedPage, setPage] = useState(1);

  if (items.length === 0) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-sm font-semibold text-slate-800">{hasItems ? "No items match" : "No stock items yet"}</p>
        <p className="mt-1 text-sm text-slate-500">
          {hasItems ? "Try another name or clear the filters." : "Add the ingredients and supplies you keep, and Alayn will warn you when they run low."}
        </p>
        <button onClick={hasItems ? onClearFilters : onAdd} className="mt-3 text-sm font-semibold text-[#D3232A] hover:underline">
          {hasItems ? "Clear filters" : "Add your first item"}
        </button>
      </div>
    );
  }

  const page = Math.min(wantedPage, Math.ceil(items.length / PAGE_SIZE));
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="@container">
      <div className={`hidden gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold text-slate-500 @3xl:grid ${COLS}`} aria-hidden="true">
        <span>Item</span>
        <span className="text-right">In stock</span>
        <span>Level</span>
        <span />
      </div>
      <ul className="divide-y divide-slate-100">
        {shown.map((item) => {
          const current = item.currentStock || 0;
          const level = current <= 0 ? "out" : current <= item.reorderThreshold ? "low" : "ok";
          return (
            <li key={item.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5 ${COLS}`}>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                <p className="truncate text-xs text-slate-500">
                  {item.category}
                  {isAllOutlets && item.outlet ? ` · ${item.outlet.name}` : ""}
                </p>
              </div>
              <p className="text-right text-sm font-semibold tabular-nums text-slate-900">
                {+current.toFixed(2)} <span className="font-normal text-slate-500">{item.unit}</span>
              </p>
              <div className="text-xs">
                {level === "ok" ? (
                  <span className="text-slate-500">Enough</span>
                ) : (
                  <span className={`inline-block rounded-md px-2 py-1 font-semibold ${level === "out" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>
                    {level === "out" ? "Out of stock" : "Running low"}
                  </span>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => onCompareSuppliers(item)} aria-label={`Compare supplier prices for ${item.name}`} className={BTN}>
                  Compare prices
                </button>
                <button id={`update-btn-${item.id}`} onClick={() => onAdjust(item)} aria-label={`Update stock of ${item.name}`} className={BTN}>
                  Update
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <Pager page={page} pageSize={PAGE_SIZE} total={items.length} noun="items" onPage={setPage} />
    </div>
  );
}
