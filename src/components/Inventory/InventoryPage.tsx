"use client";

import { useTabsPill } from "@/lib/useTabsPill";
import { useState, useMemo } from "react";
import Link from "next/link";

import { Plus, Search } from "lucide-react";

import Skeleton from "react-loading-skeleton";
import PageHeader from "@/components/common/PageHeader";
import { useBranch } from "@/lib/BranchContext";
import { useGetItemsQuery, InventoryItemApi } from "@/redux/slices/inventoryApiSlice";
import type { ComparisonOption } from "@/redux/slices/supplierApiSlice";

import InventoryNavTabs   from "./InventoryNavTabs";
import InventoryItemTable from "./InventoryItemTable";
import AddItemModal       from "./AddItemModal";
import AdjustStockModal   from "./AdjustStockModal";
import SmartPOModal       from "./SmartPOModal";
import CompareSuppliersModal from "./CompareSuppliersModal";
import MarketplacePOModal from "./MarketplacePOModal";
import { TModal }         from "@/components/ui/TModal";

export default function InventoryPage() {
  const { activeBranch, loading: branchLoading } = useBranch();

  // Production RTK Query hooks
  const {
    data: itemsResponse,
    isLoading: isLoadingItems,
    isError: isItemsError,
    refetch,
  } = useGetItemsQuery(undefined, { skip: !activeBranch });

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LOW_STOCK">("ALL");

  const [showAdd, setShowAdd] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<InventoryItemApi | null>(null);
  const [compareTarget, setCompareTarget] = useState<InventoryItemApi | null>(null);
  // The supplier product picked in Compare prices, and the stock item it is for
  const [ordering, setOrdering] = useState<{ item: InventoryItemApi; option: ComparisonOption } | null>(null);
  const [showSmartPO, setShowSmartPO] = useState(false);

  const items: InventoryItemApi[] = useMemo(() => {
    return itemsResponse?.items || [];
  }, [itemsResponse]);

  const lowStockItems = useMemo(() => {
    return items.filter((i) => (i.currentStock || 0) <= i.reorderThreshold);
  }, [items]);

  // Categories list
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(items.map((i) => i.category))).sort()],
    [items]
  );

  // Filtered items
  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    return items.filter((item) => {
      const matchesSearch = !q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
      const matchesCategory = categoryFilter === "All" || item.category === categoryFilter;
      const isLow = (item.currentStock || 0) <= item.reorderThreshold;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "LOW_STOCK" && isLow);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [items, search, categoryFilter, statusFilter]);

  const lowStockCount = lowStockItems.length;
  const statusBarRef = useTabsPill(`${statusFilter},${lowStockCount}`);
  const isPageLoading = branchLoading || isLoadingItems;

  return (
    <>
      <div className="flex flex-col min-h-full gap-6 max-w-[1500px] mx-auto pb-10">
        <PageHeader
          title="Inventory"
          subtitle="What you have in stock and what is running low"
          actions={
            <>
              <Link
                href="/inventory/count"
                className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
              >
                Count stock
              </Link>
              <button
                id="add-inventory-item-btn"
                onClick={() => setShowAdd(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#D3232A] px-4 text-sm font-semibold text-white hover:bg-[#b01e23] transition-colors"
              >
                <Plus className="h-4 w-4" /> Add item
              </button>
            </>
          }
        />

        <InventoryNavTabs />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="inventory-search"
              type="search"
              aria-label="Search stock"
              placeholder="Search stock"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div ref={statusBarRef} role="group" aria-label="Stock level" className="relative flex rounded-xl bg-slate-100 p-1">
              <span className="t-tabs-pill shadow-2xs" aria-hidden="true" />
              {([["ALL", "All"], ["LOW_STOCK", `Running low (${lowStockCount})`]] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={statusFilter === key}
                  onClick={() => setStatusFilter(key)}
                  className={`relative z-[1] h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    statusFilter === key ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {categories.length > 2 && (
              <select
                id="inventory-category-filter"
                aria-label="Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === "All" ? "All categories" : c}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {lowStockCount > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 py-2 pl-4 pr-2 text-sm text-amber-950">
            <p>
              <span className="font-semibold">
                {lowStockCount} {lowStockCount === 1 ? "item is" : "items are"} running low
              </span>
            </p>
            <button
              onClick={() => setShowSmartPO(true)}
              className="h-9 shrink-0 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              Order more
            </button>
          </div>
        )}

        {/* Main Inventory Table */}
        <div className="w-full rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden min-w-0">
          {isPageLoading ? (
            <div className="p-5 space-y-3">
              <Skeleton height={24} width="30%" className="mb-4" />
              <Skeleton count={6} height={42} borderRadius={8} className="mb-2" />
            </div>
          ) : isItemsError ? (
            <div className="px-4 py-14 text-center">
              <p className="text-sm font-semibold text-slate-800">Couldn&apos;t load your stock</p>
              <button onClick={() => refetch()} className="mt-2 text-sm font-semibold text-[#D3232A] hover:underline">
                Try again
              </button>
            </div>
          ) : (
            <InventoryItemTable
              items={filteredItems}
              onAdjust={setAdjustTarget}
              onCompareSuppliers={setCompareTarget}
              isAllOutlets={activeBranch?.id === "all"}
              hasItems={items.length > 0}
              onAdd={() => setShowAdd(true)}
              onClearFilters={() => {
                setSearch("");
                setCategoryFilter("All");
                setStatusFilter("ALL");
              }}
            />
          )}
        </div>
      </div>

      <CompareSuppliersModal
        item={compareTarget}
        onClose={() => setCompareTarget(null)}
        onOrder={(option) => {
          if (compareTarget) setOrdering({ item: compareTarget, option });
          setCompareTarget(null);
        }}
      />

      {/* Order the product picked in Compare prices */}
      <TModal open={!!ordering && !!activeBranch} onClose={() => setOrdering(null)} className={OVERLAY_CLASS}>
        {ordering && activeBranch && (
          <MarketplacePOModal
            outletId={activeBranch.id}
            supplier={{ id: ordering.option.supplierId, name: ordering.option.supplierName }}
            catalogItems={[ordering.option]}
            inventoryItems={items}
            linkedItemId={ordering.item.id}
            onClose={() => setOrdering(null)}
            onSuccess={() => setOrdering(null)}
          />
        )}
      </TModal>

      {/* Add Inventory Item Modal */}
      <TModal open={showAdd && !!activeBranch} onClose={() => setShowAdd(false)} className={OVERLAY_CLASS}>
        {activeBranch && (
          <AddItemModal
            outletId={activeBranch.id}
            onCreated={() => {
              setShowAdd(false);
              refetch();
            }}
            onClose={() => setShowAdd(false)}
          />
        )}
      </TModal>

      {/* Update Stock Modal */}
      <TModal open={!!adjustTarget && !!activeBranch} onClose={() => setAdjustTarget(null)} className={OVERLAY_CLASS}>
        {adjustTarget && activeBranch && (
          <AdjustStockModal
            outletId={activeBranch.id}
            item={adjustTarget}
            onAdjusted={() => {
              setAdjustTarget(null);
              refetch();
            }}
            onClose={() => setAdjustTarget(null)}
          />
        )}
      </TModal>

      {/* Restock Order Modal */}
      <TModal open={showSmartPO && !!activeBranch} onClose={() => setShowSmartPO(false)} className={OVERLAY_CLASS}>
        {activeBranch && (
          <SmartPOModal
            outletId={activeBranch.id}
            lowStockItems={lowStockItems}
            onClose={() => setShowSmartPO(false)}
            onSuccess={() => {
              setShowSmartPO(false);
              refetch();
            }}
          />
        )}
      </TModal>
    </>
  );
}

const OVERLAY_CLASS = "bg-black/40 p-4 overflow-y-auto";
