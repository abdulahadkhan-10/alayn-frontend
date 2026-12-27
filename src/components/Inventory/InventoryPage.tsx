"use client";

import { useTabsPill } from "@/lib/useTabsPill";
import { useState, useMemo } from "react";
import Link from "next/link";

import {
  Package,
  Search,
  Plus,
  AlertTriangle,
  RotateCcw,
  IndianRupee,
  Building2,
  Loader2,
  RefreshCw,
  Zap,
  Truck,
  Trash2,
  Filter,
  ClipboardCheck,
} from "lucide-react";

import Skeleton from "react-loading-skeleton";
import PageHeader from "@/components/common/PageHeader";
import { useBranch } from "@/lib/BranchContext";
import {
  useGetItemsQuery,
  useGetLowStockAlertsQuery,
  InventoryItemApi,
} from "@/redux/slices/inventoryApiSlice";

import InventoryNavTabs   from "./InventoryNavTabs";
import InventoryStatCard  from "./InventoryStatCard";
import InventoryItemTable from "./InventoryItemTable";
import AddItemModal       from "./AddItemModal";
import AdjustStockModal   from "./AdjustStockModal";
import SmartPOModal       from "./SmartPOModal";
import CompareSuppliersModal from "./CompareSuppliersModal";
import { TModal }         from "@/components/ui/TModal";

export default function InventoryPage() {
  const { activeBranch, branches, setActiveBranch, loading: branchLoading } = useBranch();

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
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [compareTarget, setCompareTarget] = useState<InventoryItemApi | null>(null);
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
          subtitle="Stock levels, low-stock alerts and stock counts"
          actions={
          <>
          <Link
            href="/inventory/count"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition-colors shadow-2xs"
          >
            <ClipboardCheck className="h-4 w-4" /> Count stock
          </Link>
          <button
            id="add-inventory-item-btn"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D3232A] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#b01e23] transition-colors shadow-xs"
          >
            <Plus className="h-4 w-4" /> Add Item
          </button>
          </>
          }
        />

        <InventoryNavTabs />

        {/* Search & Simple Filters Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              id="inventory-search"
              type="text"
              placeholder="Search inventory..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 py-2 text-xs sm:text-sm focus:border-slate-900 focus:outline-none transition-all font-medium"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            {/* Status Filter: All / Low Stock */}
            <div ref={statusBarRef} role="group" aria-label="Stock level" className="relative flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <span className="t-tabs-pill shadow-2xs" aria-hidden="true" />
              <button
                type="button"
                aria-pressed={statusFilter === "ALL"}
                onClick={() => setStatusFilter("ALL")}
                className={`relative z-[1] px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                  statusFilter === "ALL" ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All
              </button>
              <button
                type="button"
                aria-pressed={statusFilter === "LOW_STOCK"}
                onClick={() => setStatusFilter("LOW_STOCK")}
                className={`relative z-[1] px-3 py-1 text-xs font-bold rounded-lg transition-colors ${
                  statusFilter === "LOW_STOCK" ? "text-amber-700" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Low Stock ({lowStockCount})
              </button>
            </div>

            {/* Category Filter Dropdown */}
            <select
              id="inventory-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-slate-900 focus:outline-none bg-white font-semibold text-slate-800 cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "All Categories" : c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Compact Actionable Low Stock Alert */}
        {lowStockCount > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs sm:text-sm text-amber-950 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              <p className="font-bold">
                {lowStockCount} {lowStockCount === 1 ? "item is" : "items are"} running low
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setStatusFilter("LOW_STOCK")}
                className="text-xs text-amber-900 font-bold underline hover:text-amber-950 whitespace-nowrap"
              >
                View items
              </button>
              <button
                onClick={() => setShowSmartPO(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-amber-700 transition-colors shadow-2xs"
              >
                <Zap className="h-3.5 w-3.5 fill-current" /> Restock
              </button>
            </div>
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
            <div className="flex flex-col items-center justify-center gap-2 py-12">
              <AlertTriangle className="h-7 w-7 text-amber-500" />
              <p className="text-sm font-bold text-slate-700">Unable to load inventory from server</p>
              <button
                onClick={() => refetch()}
                className="text-xs text-[#D3232A] underline font-bold hover:text-[#b01e23]"
              >
                Try Again
              </button>
            </div>
          ) : (
            <InventoryItemTable
              items={filteredItems as any}
              onAdjust={setAdjustTarget}
              onCompareSuppliers={(item) => setCompareTarget(item as any)}
              canManage={true}
              isAllOutlets={activeBranch?.id === "all"}
              onClearFilters={() => {
                setSearch("");
                setCategoryFilter("All");
                setStatusFilter("ALL");
              }}
            />
          )}
        </div>
      </div>

      {/* Compare Suppliers Modal */}
      <CompareSuppliersModal
        isOpen={!!compareTarget}
        onClose={() => setCompareTarget(null)}
        item={compareTarget}
        onSelectSupplierForPO={() => {
          setCompareTarget(null);
          setShowSmartPO(true);
        }}
      />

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
            isDemo={false}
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
            allItems={items}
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

const OVERLAY_CLASS = "bg-black/40 backdrop-blur-xs p-4 overflow-y-auto";
