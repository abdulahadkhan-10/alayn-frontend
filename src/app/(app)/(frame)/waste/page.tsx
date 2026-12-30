"use client";

import LoadError from "@/components/common/LoadError";
import { apiErrorMessage } from "@/lib/apiError";
import { TModal } from "@/components/ui/TModal";
import React, { useState, useMemo } from "react";
import PageHeader from "@/components/common/PageHeader";
import { useBranch } from "@/lib/BranchContext";
import {
  useGetWasteLogsQuery,
  useLogWasteMutation,
  WasteLogApi,
} from "@/redux/slices/wasteApiSlice";
import { useGetItemsQuery } from "@/redux/slices/inventoryApiSlice";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import Skeleton from "react-loading-skeleton";
import NumberInput from "@/components/ui/NumberInput";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid } from "recharts";
import { useTabsPill } from "@/lib/useTabsPill";

type PeriodFilter = "TODAY" | "7_DAYS" | "THIS_MONTH" | "LAST_MONTH" | "THIS_YEAR" | "CUSTOM";

const PERIODS: { id: PeriodFilter; label: string }[] = [
  { id: "TODAY", label: "Today" },
  { id: "7_DAYS", label: "Last 7 days" },
  { id: "THIS_MONTH", label: "This month" },
  { id: "LAST_MONTH", label: "Last month" },
  { id: "THIS_YEAR", label: "This year" },
  { id: "CUSTOM", label: "Pick dates" },
];

const REASON_LABELS: Record<string, string> = {
  SPOILAGE: "Spoiled or expired",
  OVER_PREP: "Made too much",
  ERROR: "Kitchen mistake or spill",
  RETURN: "Sent back by customer",
};

const WASTE_PAGE_SIZE = 20;
const WASTE_FIELD = "h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none";

export default function WasteManagementPage() {
  const { activeBranch, loading: branchLoading } = useBranch();
  // RTK Queries
  // shortcut: totals here cover the newest 1,000 entries (the server's limit), sum on the server when a café passes that
  const {
    data: wasteLogsData,
    isLoading: isLoadingLogs,
    isFetching: isFetchingLogs,
    isError,
    refetch: refetchLogs,
  } = useGetWasteLogsQuery({ limit: 1000 }, { skip: !activeBranch });

  const { data: itemsData, isLoading: isLoadingItems } = useGetItemsQuery(undefined, { skip: !activeBranch });

  const items = itemsData?.items || [];
  const logs: WasteLogApi[] = Array.isArray(wasteLogsData)
    ? wasteLogsData
    : (wasteLogsData?.data || []);

  const isAllOutlets = activeBranch?.id === "all";

  // Form State & Modal
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [logWaste, { isLoading: isSubmitting }] = useLogWasteMutation();
  const [selectedItemId, setSelectedItemId] = useState("");
  const [quantity, setQuantity] = useState<number | "">("");
  const [reason, setReason] = useState<"SPOILAGE" | "OVER_PREP" | "RETURN" | "ERROR">("SPOILAGE");
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Time Period & Date Shortcut Filter State
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodFilter>("THIS_MONTH");
  const periodBarRef = useTabsPill(selectedPeriod);
  const [startDate, setStartDate] = useState(() => new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toLocaleDateString("en-CA"));
  const [endDate, setEndDate] = useState(() => new Date().toLocaleDateString("en-CA"));

  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<"createdAt" | "costAtLoggingPaise">("createdAt");
  const [filterReason, setFilterReason] = useState<string>("ALL");
  const [wasteOutletFilter, setWasteOutletFilter] = useState<string>("ALL");
  const [wastePage, setWastePage] = useState(1);

  const selectedItem = items.find((i) => i.id === selectedItemId);
  const numQty = Number(quantity) || 0;
  const calculatedCostRupees =
    selectedItem && numQty ? (numQty * (selectedItem.unitCostPaise / 100)).toFixed(2) : "0.00";
  const remainingStock = selectedItem ? selectedItem.currentStock - numQty : 0;

  const isPageLoading = branchLoading || isLoadingLogs;

  // Helper date logic
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentDay = now.getDate();

  const periodFilteredLogs = useMemo(() => {
    const day = (offset: number) => new Date(currentYear, currentMonth, currentDay + offset);
    const typed = (value: string, offset = 0) => {
      const [y, m, d] = value.split("-").map(Number);
      return new Date(y, m - 1, d + offset);
    };
    const ranges: Record<PeriodFilter, [Date | null, Date | null]> = {
      TODAY: [day(0), null],
      "7_DAYS": [day(-6), null],
      THIS_MONTH: [new Date(currentYear, currentMonth, 1), null],
      LAST_MONTH: [new Date(currentYear, currentMonth - 1, 1), new Date(currentYear, currentMonth, 1)],
      THIS_YEAR: [new Date(currentYear, 0, 1), null],
      CUSTOM: [startDate ? typed(startDate) : null, endDate ? typed(endDate, 1) : null],
    };
    const [from, before] = ranges[selectedPeriod];
    return logs.filter((log) => {
      const at = new Date(log.createdAt);
      return (!from || at >= from) && (!before || at < before);
    });
  }, [logs, selectedPeriod, currentYear, currentMonth, currentDay, startDate, endDate]);

  // Analytics Metrics
  const periodTotalLossRupees = useMemo(() => {
    const paise = periodFilteredLogs.reduce((acc, log) => acc + (log.costAtLoggingPaise || 0), 0);
    return paise / 100;
  }, [periodFilteredLogs]);

  // Daily Trend Chart Data for Selected Period
  const wasteTrendData = useMemo(() => {
    const map: Record<string, { date: string; loss: number; count: number }> = {};

    periodFilteredLogs.forEach((log) => {
      const dateKey = new Date(log.createdAt).toLocaleDateString("en-IN", { month: "short", day: "2-digit" });
      if (!map[dateKey]) {
        map[dateKey] = { date: dateKey, loss: 0, count: 0 };
      }
      map[dateKey].loss += (log.costAtLoggingPaise || 0) / 100;
      map[dateKey].count += 1;
    });

    // Records arrive newest first; a chart reads oldest to newest
    return Object.values(map).reverse();
  }, [periodFilteredLogs]);

  // Top Wasted Ingredient in Selected Period
  const topWastedIngredient = useMemo(() => {
    const costMap: Record<string, { name: string; unit: string; totalCostPaise: number; count: number }> = {};
    periodFilteredLogs.forEach((log) => {
      const name = log.item?.name || "Unknown Item";
      const unit = log.item?.unit || "units";
      if (!costMap[name]) {
        costMap[name] = { name, unit, totalCostPaise: 0, count: 0 };
      }
      costMap[name].totalCostPaise += log.costAtLoggingPaise || 0;
      costMap[name].count += 1;
    });

    const sorted = Object.values(costMap).sort((a, b) => b.totalCostPaise - a.totalCostPaise);
    return sorted[0] || null;
  }, [periodFilteredLogs]);

  // Reason Breakdown Stats for Selected Period
  const reasonBreakdown = useMemo(() => {
    const map: Record<string, { count: number; totalCostPaise: number }> = {
      SPOILAGE: { count: 0, totalCostPaise: 0 },
      OVER_PREP: { count: 0, totalCostPaise: 0 },
      ERROR: { count: 0, totalCostPaise: 0 },
      RETURN: { count: 0, totalCostPaise: 0 },
    };

    periodFilteredLogs.forEach((log) => {
      if (map[log.reason]) {
        map[log.reason].count += 1;
        map[log.reason].totalCostPaise += log.costAtLoggingPaise || 0;
      }
    });

    const totalPaise = periodTotalLossRupees * 100;

    return [
      { key: "SPOILAGE", label: REASON_LABELS.SPOILAGE },
      { key: "OVER_PREP", label: REASON_LABELS.OVER_PREP },
      { key: "ERROR", label: REASON_LABELS.ERROR },
      { key: "RETURN", label: REASON_LABELS.RETURN },
    ].map((item) => {
      const stat = map[item.key] || { count: 0, totalCostPaise: 0 };
      const percentage = totalPaise > 0 ? ((stat.totalCostPaise / totalPaise) * 100).toFixed(1) : "0.0";
      return {
        ...item,
        count: stat.count,
        costRupees: (stat.totalCostPaise / 100).toFixed(2),
        percentage: Number(percentage),
      };
    });
  }, [periodFilteredLogs, periodTotalLossRupees]);

  const availableOutlets = useMemo(() => {
    const map = new Map<string, string>();
    logs.forEach((l) => {
      if (l.outlet) map.set(l.outlet.id, l.outlet.name);
      else if (l.item?.outlet) map.set(l.item.outlet.id, l.item.outlet.name);
    });
    items.forEach((i) => {
      if (i.outlet) map.set(i.outlet.id, i.outlet.name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [logs, items]);

  // Processed Logs for Table
  const processedLogs = useMemo(() => {
    let result = [...periodFilteredLogs];

    if (isAllOutlets && wasteOutletFilter !== "ALL") {
      result = result.filter(
        (l) => l.outlet?.id === wasteOutletFilter || l.outletId === wasteOutletFilter || l.item?.outlet?.id === wasteOutletFilter
      );
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(
        (l) =>
          l.item?.name.toLowerCase().includes(q) ||
          l.item?.sku.toLowerCase().includes(q) ||
          l.reason.toLowerCase().includes(q) ||
          (l.notes && l.notes.toLowerCase().includes(q))
      );
    }

    if (filterReason !== "ALL") {
      result = result.filter((l) => l.reason === filterReason);
    }

    result.sort((a, b) => {
      let valA: any = a[sortField];
      let valB: any = b[sortField];
      if (sortField === "createdAt") {
        valA = new Date(a.createdAt).getTime();
        valB = new Date(b.createdAt).getTime();
      }
      return valB - valA;
    });

    return result;
  }, [periodFilteredLogs, isAllOutlets, wasteOutletFilter, searchTerm, filterReason, sortField]);

  const handleLogWasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedItemId) return setFeedback("Choose an item.");

    if (!Number.isFinite(numQty) || numQty <= 0) {
      return setFeedback("Enter how much was wasted.");
    }

    if (selectedItem && numQty > selectedItem.currentStock) {
      return setFeedback(`You only have ${selectedItem.currentStock} ${selectedItem.unit} in stock.`);
    }

    try {
      await logWaste({
        itemId: selectedItemId,
        quantity: numQty,
        reason,
        notes: notes.trim() || undefined,
      }).unwrap();

      setQuantity("");
      setSelectedItemId("");
      setNotes("");
      setShowRecordModal(false);
    } catch (err: any) {
      setFeedback(apiErrorMessage(err, "Waste not saved. Please try again."));
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "Logged Date",
      "Item Name",
      "SKU",
      "Category",
      "Quantity",
      "Unit",
      "Unit Rate (INR)",
      "Loss Value (INR)",
      "Reason",
      "Notes",
    ];
    const rows = processedLogs.map((log) => [
      new Date(log.createdAt).toLocaleString("en-IN").replace(",", ""),
      `"${(log.item?.name || 'Item').replace(/"/g, '""')}"`,
      `"${(log.item?.sku || '').replace(/"/g, '""')}"`,
      `"${(log.item?.category || '').replace(/"/g, '""')}"`,
      log.quantity,
      log.item?.unit || "",
      (((log.unitCostAtLoggingPaise ?? log.item?.unitCostPaise) || 0) / 100).toFixed(2),
      (log.costAtLoggingPaise / 100).toFixed(2),
      REASON_LABELS[log.reason] ?? log.reason,
      `"${(log.notes || '').replace(/"/g, '""')}"`,
    ]);

    // A file, not a link address: a "#" in a note used to cut the download short. The BOM keeps ₹ and Hindi readable in Excel
    const url = URL.createObjectURL(new Blob(["\uFEFF" + [headers, ...rows].map((r) => r.join(",")).join("\r\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `waste_report_${selectedPeriod.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const topReason = reasonBreakdown.reduce((a, b) => (b.count > a.count ? b : a));
  const totalWastePages = Math.max(1, Math.ceil(processedLogs.length / WASTE_PAGE_SIZE));
  const safeWastePage = Math.min(wastePage, totalWastePages);
  const paginatedLogs = processedLogs.slice((safeWastePage - 1) * WASTE_PAGE_SIZE, safeWastePage * WASTE_PAGE_SIZE);

  return (
    <>
      <div className="mx-auto max-w-[1500px] space-y-6 pb-16 text-slate-900">
        <PageHeader
          title="Waste"
          subtitle="Food thrown away and what it cost you."
          actions={
            <>
              <button type="button" onClick={handleExportCSV} disabled={processedLogs.length === 0} className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                Download
              </button>
              <button type="button" onClick={() => { setFeedback(null); setShowRecordModal(true); }} className="h-10 rounded-xl bg-[#D3232A] px-4 text-sm font-semibold text-white hover:bg-[#b01e23]">
                Record waste
              </button>
            </>
          }
        />

        {isPageLoading ? (
          <Skeleton count={6} height={56} borderRadius={12} />
        ) : isError && !wasteLogsData ? (
          <LoadError what="your waste records" onRetry={refetchLogs} busy={isFetchingLogs} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <div ref={periodBarRef} role="group" aria-label="Period" className="relative flex max-w-full flex-wrap rounded-xl bg-slate-100 p-1">
                <span className="t-tabs-pill shadow-xs" aria-hidden="true" />
                {PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selectedPeriod === p.id}
                    onClick={() => { setSelectedPeriod(p.id); setWastePage(1); }}
                    className={`relative z-[1] h-9 rounded-lg px-3 text-sm font-medium transition-colors ${selectedPeriod === p.id ? "text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {selectedPeriod === "CUSTOM" && (
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <div className="w-36"><CustomDatePicker value={startDate} onChange={setStartDate} /></div>
                  to
                  <div className="w-36"><CustomDatePicker value={endDate} onChange={setEndDate} /></div>
                </div>
              )}
            </div>

            <dl className="grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-3">
              <div className="bg-white p-5">
                <dt className="text-sm text-slate-500">Lost in this period</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">₹{periodTotalLossRupees.toLocaleString("en-IN", { maximumFractionDigits: 0 })}</dd>
                <dd className="mt-0.5 text-sm text-slate-500">{periodFilteredLogs.length} {periodFilteredLogs.length === 1 ? "record" : "records"}</dd>
              </div>
              <div className="bg-white p-5">
                <dt className="text-sm text-slate-500">Costs you the most</dt>
                <dd className="mt-1 truncate text-lg font-semibold">{topWastedIngredient?.name ?? "Nothing wasted"}</dd>
                {topWastedIngredient && <dd className="mt-0.5 text-sm text-slate-500">₹{(topWastedIngredient.totalCostPaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</dd>}
              </div>
              <div className="bg-white p-5">
                <dt className="text-sm text-slate-500">Most common reason</dt>
                <dd className="mt-1 truncate text-lg font-semibold">{topReason.count > 0 ? topReason.label : "None yet"}</dd>
                {topReason.count > 0 && <dd className="mt-0.5 text-sm text-slate-500">{topReason.count} of {periodFilteredLogs.length}</dd>}
              </div>
            </dl>

            {wasteTrendData.length > 1 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-semibold">Loss by day</h2>
                <div className="mt-3 h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={wasteTrendData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#64748b" }} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip cursor={{ fill: "#f8fafc" }} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }} formatter={(v: any) => [`₹${Number(v).toFixed(0)}`, "Lost"]} />
                      <Bar dataKey="loss" fill="#D3232A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-4">
                <h2 className="mr-auto text-base font-semibold">Records</h2>
                <input
                  type="search"
                  aria-label="Find an item"
                  placeholder="Find an item"
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setWastePage(1); }}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none sm:w-52"
                />
                {isAllOutlets && availableOutlets.length > 1 && (
                  <select aria-label="Outlet" value={wasteOutletFilter} onChange={(e) => { setWasteOutletFilter(e.target.value); setWastePage(1); }} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm">
                    <option value="ALL">All outlets</option>
                    {availableOutlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                )}
                <select aria-label="Reason" value={filterReason} onChange={(e) => { setFilterReason(e.target.value); setWastePage(1); }} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm">
                  <option value="ALL">All reasons</option>
                  {Object.entries(REASON_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <select
                  aria-label="Sort by"
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as typeof sortField)}
                  className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="createdAt">Newest first</option>
                  <option value="costAtLoggingPaise">Highest loss first</option>
                </select>
              </div>

              {processedLogs.length === 0 ? (
                <p className="px-6 py-14 text-center text-sm text-slate-500">
                  {periodFilteredLogs.length === 0 ? "No waste recorded in this period." : "Nothing matches your search."}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {paginatedLogs.map((log) => (
                    <li key={log.id} className="flex items-start justify-between gap-4 px-4 py-3.5 sm:px-5">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {log.item?.name || "Deleted item"} <span className="font-normal text-slate-500">{log.quantity} {log.item?.unit}</span>
                        </p>
                        <p className="mt-0.5 text-sm text-slate-500">
                          {[REASON_LABELS[log.reason] ?? log.reason, new Date(log.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), isAllOutlets && (log.outlet?.name || log.item?.outlet?.name)].filter(Boolean).join(" · ")}
                        </p>
                        {log.notes && <p className="mt-1 break-words text-sm text-slate-700">{log.notes}</p>}
                      </div>
                      <p className="shrink-0 font-semibold tabular-nums">₹{(log.costAtLoggingPaise / 100).toFixed(2)}</p>
                    </li>
                  ))}
                </ul>
              )}

              {totalWastePages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:px-5">
                  <span>Page {safeWastePage} of {totalWastePages}</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setWastePage(safeWastePage - 1)} disabled={safeWastePage === 1} className="h-9 rounded-lg border border-slate-200 px-3 font-medium hover:bg-slate-50 disabled:opacity-40">Previous</button>
                    <button type="button" onClick={() => setWastePage(safeWastePage + 1)} disabled={safeWastePage >= totalWastePages} className="h-9 rounded-lg border border-slate-200 px-3 font-medium hover:bg-slate-50 disabled:opacity-40">Next</button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      <TModal open={showRecordModal} onClose={() => setShowRecordModal(false)} className="bg-slate-900/50 p-4">
        {showRecordModal && (
          <form role="dialog" aria-modal="true" aria-labelledby="waste-title" onSubmit={handleLogWasteSubmit} className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 id="waste-title" className="text-lg font-semibold">Record waste</h2>
              <p className="text-sm text-slate-500">This is taken out of your stock.</p>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div>
                <label htmlFor="waste-item" className="mb-1.5 block text-sm font-medium text-slate-700">What was wasted?</label>
                <select id="waste-item" required disabled={isLoadingItems} value={selectedItemId} onChange={(e) => setSelectedItemId(e.target.value)} className={WASTE_FIELD}>
                  <option value="">{isLoadingItems ? "Loading…" : "Choose an item"}</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}{isAllOutlets && i.outlet ? `, ${i.outlet.name}` : ""} ({i.currentStock} {i.unit} in stock)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="waste-quantity" className="mb-1.5 block text-sm font-medium text-slate-700">How much?{selectedItem && ` (${selectedItem.unit})`}</label>
                <NumberInput id="waste-quantity" allowEmpty min={0} required value={quantity} onChange={setQuantity} className={WASTE_FIELD} />
                {selectedItem && numQty > 0 && (
                  <p className="mt-1.5 text-sm text-slate-600">
                    Costs you <span className="font-semibold text-slate-900">₹{calculatedCostRupees}</span>. {Math.max(0, Number(remainingStock.toFixed(2)))} {selectedItem.unit} will be left.
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="waste-reason" className="mb-1.5 block text-sm font-medium text-slate-700">Why?</label>
                <select id="waste-reason" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className={WASTE_FIELD}>
                  {Object.entries(REASON_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="waste-notes" className="mb-1.5 block text-sm font-medium text-slate-700">Note (optional)</label>
                <textarea id="waste-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${WASTE_FIELD} h-auto py-2.5`} />
              </div>
              {feedback && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800">{feedback}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-3">
              <button type="button" onClick={() => setShowRecordModal(false)} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
              <button type="submit" disabled={isSubmitting || !selectedItemId || numQty <= 0} className="h-10 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23] disabled:opacity-50">
                {isSubmitting ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        )}
      </TModal>
    </>
  );
}
