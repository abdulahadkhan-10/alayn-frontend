"use client";

import LoadError from "@/components/common/LoadError";
import PageHeader from "@/components/common/PageHeader";
import { TModal } from "@/components/ui/TModal";
import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Order,
  CompletedDatePreset,
  CompletedOrdersParams,
  useGetCompletedOrdersQuery,
  useGetCompletedOrdersSummaryQuery,
  useLazyGetOrderByIdQuery,
} from "@/redux/slices/orderApiSlice";
import { useAppSelector } from "@/redux/store/hooks";
import { useBranch } from "@/lib/BranchContext";
import { useGetEmployeesQuery } from "@/redux/slices/employeeApiSlice";
import { showToast } from "@/lib/toast";
import { appOrderLabel } from "@/lib/appOrder";
import {
  Search,
  RefreshCw,
  Filter,
  CreditCard,
  Utensils,
  Layers,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  ReceiptIndianRupeeIcon,
  Eye,
  Clock,
  UserCheck,
  X,
  Check,
  Printer,
} from "lucide-react";
import ThermalReceipt from "@/components/pos/ThermalReceipt";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import ThermalKOT from "@/components/pos/ThermalKOT";
import { getKitchenModeCapabilities } from "@/lib/kitchenMode";
import { PAYMENT_METHOD_LABELS, describePaymentLines, formatPaise, getPaymentLines } from "@/lib/splitPayment";

export default function CompletedOrdersPage() {
  const user = useAppSelector((state) => state.auth.user);
  const { activeBranch } = useBranch();
  const kitchenCaps = getKitchenModeCapabilities(activeBranch?.kitchenMode);
  const currentOutletId =
    activeBranch?.id && activeBranch.id !== "all" ? activeBranch.id : null;

  const isStaffRole = user?.role === "STAFF";
  // Workforce employee records for the staff filter dropdown (owners / managers only)
  const { data: employeesRaw } = useGetEmployeesQuery(
    currentOutletId ? { outletId: currentOutletId, limit: 200, offset: 0 } : undefined,
    { skip: isStaffRole }
  );
  const allEmployees: any[] = Array.isArray(employeesRaw)
    ? employeesRaw
    : (employeesRaw as any)?.data || [];

  // Filters State. A staff member's own orders are picked out by the server.
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  // Starts on today: "All time" adds up the outlet's whole history
  const [dateRange, setDateRange] = useState<"ALL" | CompletedDatePreset | "CUSTOM">("TODAY");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedStaff, setSelectedStaff] = useState<string>("ALL");
  const [selectedSource, setSelectedSource] = useState<string>("ALL");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("ALL");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Detail & Print Modal state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [printingOrder, setPrintingOrder] = useState<any>(null);
  const [printingKOT, setPrintingKOT] = useState<any>(null);

  // Search waits until typing pauses, so each keystroke isn't a request
  React.useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput.trim()), 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Every filter runs on the server; the list and the totals share them
  const filterParams: CompletedOrdersParams = useMemo(
    () => ({
      datePreset: dateRange !== "ALL" && dateRange !== "CUSTOM" ? dateRange : undefined,
      startDate: dateRange === "CUSTOM" ? startDate || undefined : undefined,
      endDate: dateRange === "CUSTOM" ? endDate || undefined : undefined,
      source: selectedSource !== "ALL" ? selectedSource : undefined,
      paymentMethod: selectedPaymentMethod !== "ALL" ? selectedPaymentMethod : undefined,
      placedByName: !isStaffRole && selectedStaff !== "ALL" ? selectedStaff : undefined,
      search: searchQuery || undefined,
    }),
    [dateRange, startDate, endDate, selectedSource, selectedPaymentMethod, selectedStaff, isStaffRole, searchQuery]
  );

  // A filter change goes back to page 1 before rendering, so the old page number is never requested
  const filterKey = `${JSON.stringify(filterParams)}|${pageSize}`;
  const [pageFilterKey, setPageFilterKey] = useState(filterKey);
  if (pageFilterKey !== filterKey) {
    setPageFilterKey(filterKey);
    setCurrentPage(1);
  }

  const {
    data: pageData,
    isLoading,
    isFetching,
    isError,
    refetch: refetchPage,
  } = useGetCompletedOrdersQuery({ ...filterParams, page: currentPage, limit: pageSize });

  const {
    data: summary,
    isLoading: isSummaryLoading,
    isFetching: isSummaryFetching,
    isError: summaryFailed,
    refetch: refetchSummary,
  } = useGetCompletedOrdersSummaryQuery(filterParams);

  const refetch = () => {
    refetchPage();
    refetchSummary();
  };

  // The full bill (outlet details, cashier) is loaded only when it's printed
  const [loadOrder] = useLazyGetOrderByIdQuery();
  const [loadingPrintId, setLoadingPrintId] = useState<string | null>(null);
  const openPrint = async (order: Order, kind: "BILL" | "KOT") => {
    setLoadingPrintId(order.id);
    try {
      const full = await loadOrder(order.id, true).unwrap();
      if (kind === "BILL") setPrintingOrder(full);
      else setPrintingKOT(full);
    } catch {
      showToast.error("Couldn't load this bill", "Please try again.");
    } finally {
      setLoadingPrintId(null);
    }
  };

  const paginatedOrders: Order[] = pageData?.orders ?? [];
  const totalOrders = pageData?.total ?? 0;
  const totalRevenue = (summary?.revenuePaise ?? 0) / 100;
  const avgOrderValue = (summary?.averageOrderPaise ?? 0) / 100;
  const collectionsByMethod = {
    totals: summary?.collections ?? {},
    splitBills: summary?.splitBills ?? 0,
  };

  // Pagination Math
  const totalPages = Math.ceil(totalOrders / pageSize) || 1;

  const getItemPrice = (item: any) =>
    ((item.unitPricePaise !== undefined
      ? item.unitPricePaise
      : item.menuItem?.price
        ? item.menuItem.price * 100
        : 0) / 100) * item.quantity;

  return (
    <>
      <div className="max-w-[1500px] mx-auto space-y-6 pb-12">

        {/* ── Page Header ── */}
        <PageHeader
          title="Completed Orders"
          subtitle={
            isStaffRole
              ? "History of completed orders assigned to or served by you"
              : "Complete order archive with advanced filtering and invoice breakdown"
          }
          actions={
          <div className="flex items-center gap-2.5">
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Live Orders
            </Link>
            {isStaffRole && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                <UserCheck className="w-4 h-4 text-amber-600" />
                Showing Your Orders Only
              </span>
            )}
            <button
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin text-emerald-600" : ""}`} />
              Refresh
            </button>
          </div>
          }
        />

        {/* No totals when they couldn't be loaded: ₹0 would look like no sales */}
        {summaryFailed && !summary ? (
          !isError && <LoadError what="the totals" onRetry={refetchSummary} busy={isSummaryFetching} />
        ) : (
        <>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-4 sm:p-5 rounded-2xl shadow-sm relative overflow-hidden">
            <div className="absolute right-3 top-3 bg-white/10 p-2.5 rounded-xl">
              <IndianRupee className="w-6 h-6 text-emerald-100" />
            </div>
            <p className="text-xs font-bold text-emerald-100 uppercase tracking-wider">
              Total Revenue (Completed)
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold mt-1">
              {isSummaryLoading ? "…" : `₹${totalRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
            </h3>
            <p className="text-[11px] text-emerald-200 mt-1 font-medium">
              Across {summary?.orderCount ?? 0} orders{isSummaryFetching && !isSummaryLoading ? " · updating…" : ""}
            </p>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs relative">
            <div className="absolute right-3 top-3 bg-blue-50 p-2.5 rounded-xl text-blue-600">
              <ReceiptIndianRupeeIcon className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Total Completed Tickets
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A] mt-1">
              {isSummaryLoading ? "…" : summary ? summary.orderCount : "–"}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              Filtered count
            </p>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs relative">
            <div className="absolute right-3 top-3 bg-amber-50 p-2.5 rounded-xl text-amber-600">
              <Layers className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Average Order Value
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A] mt-1">
              {isSummaryLoading ? "…" : summary ? `₹${avgOrderValue.toFixed(2)}` : "–"}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              Per ticket average
            </p>
          </div>
        </div>

        {/* ── Collections by payment method ── */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" />
              Collections by Payment Method
            </p>
            {collectionsByMethod.splitBills > 0 && (
              <span className="text-[11px] font-semibold text-slate-500">
                {collectionsByMethod.splitBills} split bill{collectionsByMethod.splitBills === 1 ? "" : "s"} counted per part
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(["CASH", "UPI", "CARD", "SWIGGY", "ZOMATO", "EAZYDINER"] as const)
              .filter((method) => collectionsByMethod.totals[method]?.bills > 0 || !["SWIGGY", "ZOMATO", "EAZYDINER"].includes(method))
              .map((method) => {
              const entry = collectionsByMethod.totals[method];
              return (
                <div key={method} className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5">
                  <span className="block text-[11px] font-bold text-slate-500">{PAYMENT_METHOD_LABELS[method]}</span>
                  <span className="block text-lg font-bold text-[#1B2A4A] tabular-nums">{formatPaise(entry?.paise || 0)}</span>
                  <span className="block text-[10px] text-slate-400 font-medium">
                    {entry?.bills || 0} bill{(entry?.bills || 0) === 1 ? "" : "s"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        </>
        )}

        {/* ── Advanced Filter Bar ── */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#D3232A]" />
              <h2 className="text-sm font-bold text-[#1B2A4A]">Filter Orders</h2>
            </div>
            {(searchInput || dateRange !== "TODAY" || selectedStaff !== "ALL" || selectedSource !== "ALL" || selectedPaymentMethod !== "ALL") && (
              <button
                onClick={() => {
                  setSearchInput("");
                  setSearchQuery("");
                  setDateRange("TODAY");
                  setStartDate("");
                  setEndDate("");
                  setSelectedStaff("ALL");
                  setSelectedSource("ALL");
                  setSelectedPaymentMethod("ALL");
                }}
                className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input aria-label="Search order no., table, staff"
                type="text"
                placeholder="Search order no., table, staff..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#1B2A4A] transition"
              />
            </div>

            {/* Date Range Selector */}
            <div>
              <select aria-label="Period"
                value={dateRange}
                onChange={(e: any) => setDateRange(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:border-[#1B2A4A] transition"
              >
                <option value="TODAY">Today</option>
                <option value="YESTERDAY">Yesterday</option>
                <option value="LAST_7_DAYS">Last 7 Days</option>
                <option value="LAST_30_DAYS">Last 30 Days</option>
                <option value="ALL">All Time</option>
                <option value="CUSTOM">Custom Date Range</option>
              </select>
            </div>

            {/* Order Source Channel Filter */}
            <div>
              <select aria-label="Channel"
                value={selectedSource}
                onChange={(e) => setSelectedSource(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:border-[#1B2A4A] transition"
              >
                <option value="ALL">All Channels</option>
                <option value="TABLE">Table (Dine-in)</option>
                <option value="COUNTER">Counter</option>
                <option value="QR">QR Ordering</option>
                <option value="DELIVERY">Delivery</option>
              </select>
            </div>

            {/* Payment Method Filter */}
            <div>
              <select aria-label="Payment method"
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:border-[#1B2A4A] transition"
              >
                <option value="ALL">All Payment Methods</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="UPI">UPI</option>
                <option value="SWIGGY">Swiggy</option>
                <option value="ZOMATO">Zomato</option>
                <option value="EAZYDINER">EazyDiner</option>
              </select>
            </div>

            {/* Staff Filter (For Owner / Manager) */}
            <div>
              {!isStaffRole ? (
                <select aria-label="Staff member"
                  value={selectedStaff}
                  onChange={(e) => setSelectedStaff(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:bg-white focus:outline-none focus:border-[#1B2A4A] transition"
                >
                  <option value="ALL">All Staff Members</option>
                  {allEmployees.map((emp) => (
                    <option key={emp.id} value={emp.user?.name || emp.name}>
                      {emp.user?.name || emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="w-full px-3 py-2 text-xs font-bold bg-slate-100 border border-slate-200 rounded-xl text-slate-500 truncate">
                  Staff: {user?.name || "You"}
                </div>
              )}
            </div>
          </div>

          {/* Custom Date Inputs if CUSTOM selected */}
          {dateRange === "CUSTOM" && (
            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <span>From:</span>
                <input aria-label="From"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1B2A4A]"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <span>To:</span>
                <input aria-label="To"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1B2A4A]"
                />
              </div>
            </div>
          )}
        </div>

        {/* ── Table & Orders List ── */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {isLoading ? (
              <SkeletonTheme baseColor="#E2E8F0" highlightColor="#F8FAFC">
                <div className="p-4 space-y-3 text-left">
                  {[1, 2, 3, 4, 5, 6].map((idx) => (
                    <div key={idx} className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 bg-slate-50/40 gap-4">
                      <div className="space-y-1.5">
                        <Skeleton width={110} height={16} borderRadius={4} />
                        <Skeleton width={90} height={12} borderRadius={4} />
                      </div>
                      <Skeleton width={90} height={24} borderRadius={8} />
                      <Skeleton width={100} height={16} borderRadius={4} />
                      <Skeleton width={160} height={16} borderRadius={4} />
                      <Skeleton width={70} height={22} borderRadius={6} />
                      <Skeleton width={80} height={18} borderRadius={4} />
                    </div>
                  ))}
                </div>
              </SkeletonTheme>
          ) : isError && !pageData ? (
            <LoadError what="completed orders" onRetry={refetch} busy={isFetching} />
          ) : paginatedOrders.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <ReceiptIndianRupeeIcon className="w-12 h-12 mx-auto text-slate-300 mb-3" />
              <h3 className="text-base font-bold text-slate-700">No completed orders found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                No completed orders match your current filters or search criteria. Try adjusting the filters above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500 tracking-wider">
                    <th className="py-3.5 px-4">Order ID & Date</th>
                    <th className="py-3.5 px-4">Source / Table</th>
                    <th className="py-3.5 px-4">Staff Member</th>
                    <th className="py-3.5 px-4">Items Summary</th>
                    <th className="py-3.5 px-4">Payment Method</th>
                    <th className="py-3.5 px-4 text-right">Total Amount</th>
                    <th className="py-3.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedOrders.map((order) => {
                    const tableNum =
                      order.tableNo !== undefined && order.tableNo !== null
                        ? Number(order.tableNo)
                        : (order as any).tableNumber !== undefined &&
                          (order as any).tableNumber !== null
                          ? Number((order as any).tableNumber)
                          : null;

                    const displayNo =
                      order.orderNo ||
                      (order as any).orderNumber ||
                      order.id.slice(0, 8);
                    const paymentLines = getPaymentLines(order);

                    return (
                      <tr key={order.id} className="hover:bg-slate-50/60 transition group">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-[#1B2A4A]">
                            {displayNo}
                          </div>
                          <div className="text-[10px] font-medium text-slate-400 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {new Date(order.createdAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {tableNum !== null ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-[#D3232A] font-bold border border-rose-100 text-[11px]">
                              <Utensils className="w-3 h-3" /> Table {tableNum}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold border border-indigo-100 text-[11px]">
                              <CreditCard className="w-3 h-3" /> {order.appOrder ? appOrderLabel(order.appOrder) : "Counter Direct"}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 font-semibold text-slate-700">
                          {order.placedByName ? (
                            <div className="flex items-center gap-1.5">
                              <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600">
                                {order.placedByName.charAt(0).toUpperCase()}
                              </span>
                              <span>{order.placedByName}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Unassigned</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 max-w-[220px]">
                          <div className="truncate font-medium text-slate-800">
                            {order.orderItems && order.orderItems.length > 0
                              ? order.orderItems
                                .map((i) => `${i.quantity}x ${i.menuItem?.name || "Item"}`)
                                .join(", ")
                              : "No items"}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {order.orderItems?.length || 0} unique item(s)
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 text-[11px]">
                            <Check className="w-3 h-3 text-emerald-600" />
                            {paymentLines.length > 1 ? "SPLIT" : order.paymentMethod || "CASH"}
                          </span>
                          {paymentLines.length > 1 && (
                            <div className="mt-1 space-y-0.5 text-[10px] text-slate-500 font-medium tabular-nums">
                              {paymentLines.map((line, idx) => (
                                <div key={idx}>
                                  {line.label} {formatPaise(line.amountPaise)}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <span className="text-sm font-bold text-[#1B2A4A]">
                            ₹{order.totalAmount.toFixed(2)}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setSelectedOrder(order)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-[#1B2A4A] hover:text-white text-slate-700 text-xs font-bold transition cursor-pointer"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            <button
                              onClick={() => openPrint(order, "BILL")}
                              disabled={loadingPrintId === order.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700 text-xs font-bold transition border border-emerald-200 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                              title="Print Thermal Bill"
                            >
                              {loadingPrintId === order.id ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Printer className="w-3.5 h-3.5" />
                              )}
                              Bill
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Pagination Footer ── */}
          {!isLoading && totalOrders > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-slate-100 bg-slate-50/50">
              <div className="text-xs text-slate-500 font-medium">
                Showing{" "}
                <span className="font-bold text-slate-800">
                  {(currentPage - 1) * pageSize + 1}
                </span>{" "}
                to{" "}
                <span className="font-bold text-slate-800">
                  {Math.min(currentPage * pageSize, totalOrders)}
                </span>{" "}
                of{" "}
                <span className="font-bold text-slate-800">
                  {totalOrders}
                </span>{" "}
                completed orders
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span>Per page:</span>
                  <select aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold focus:outline-none"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button aria-label="Previous"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    <ChevronLeft className="w-4 h-4 text-slate-600" />
                  </button>

                  <span className="text-xs font-bold text-slate-700 px-2">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button aria-label="Next"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    <ChevronRight className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Order Detail Modal / Drawer ── */}
        <TModal open={!!selectedOrder} className="p-4 bg-black/50 backdrop-blur-xs">
          {selectedOrder && (
            <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 space-y-0">

              {/* Modal Header */}
              <div className="bg-[#1B2A4A] text-white p-5 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <ReceiptIndianRupeeIcon className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-lg font-bold">
                      Order {selectedOrder.orderNo || (selectedOrder as any).orderNumber || selectedOrder.id.slice(0, 8)}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {new Date(selectedOrder.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <button aria-label="Close"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl text-xs">
                  <div>
                    <span className="text-slate-400 font-medium block">Source</span>
                    <span className="font-bold text-slate-800">
                      {selectedOrder.appOrder ? appOrderLabel(selectedOrder.appOrder) : selectedOrder.tableNo ? `Table ${selectedOrder.tableNo}` : "Counter Direct"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Staff Member</span>
                    <span className="font-bold text-slate-800">
                      {selectedOrder.placedByName || "Unassigned"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Payment Status</span>
                    <span className="font-bold text-emerald-600 uppercase">
                      CONFIRMED ({describePaymentLines(selectedOrder, selectedOrder.paymentMethod || "CASH")})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Order Status</span>
                    <span className="font-bold text-emerald-700 uppercase">
                      COMPLETED
                    </span>
                  </div>
                  {selectedOrder.appOrder && (
                    <div className="col-span-2">
                      <span className="text-slate-600 font-medium block">Rider</span>
                      <span className="font-bold text-slate-800">
                        {selectedOrder.appOrder.selfDelivery
                          ? "Your own delivery"
                          : [selectedOrder.appOrder.rider?.name, selectedOrder.appOrder.rider?.phone].filter(Boolean).join(" · ") || "No rider details"}
                      </span>
                    </div>
                  )}
                </div>

                {/* Item list */}
                <div>
                  <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-2">
                    Ordered Items
                  </h4>
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                    {selectedOrder.orderItems && selectedOrder.orderItems.length > 0 ? (
                      selectedOrder.orderItems.map((item, idx) => {
                        // Removed from the bill: keep it visible for the audit, but not as a charge
                        const isRemoved = (item as any).status === "CANCELLED";
                        return (
                        <div
                          key={idx}
                          className={`flex items-center justify-between p-3 text-xs ${isRemoved ? "bg-rose-50/40 opacity-70 line-through" : "bg-white"}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-[#1B2A4A] text-[11px]">
                              {item.quantity}x
                            </span>
                            <div>
                              <p className="font-bold text-slate-800">
                                {item.menuItem?.name || "Item"}
                              </p>
                              {item.notes && (
                                <p className="text-[10px] text-slate-400 italic">
                                  Note: {item.notes}
                                </p>
                              )}
                            </div>
                          </div>
                          {isRemoved ? (
                            <span className="text-[10px] font-bold uppercase text-rose-600 no-underline">
                              Removed
                            </span>
                          ) : (
                            <span className="font-bold text-slate-800">
                              ₹{getItemPrice(item).toFixed(2)}
                            </span>
                          )}
                        </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-xs text-slate-400 italic">
                        No item breakdown available
                      </div>
                    )}
                  </div>
                </div>

                {/* Amount Calculation */}
                <div className="p-4 bg-slate-50 rounded-2xl space-y-2 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>₹{selectedOrder.subtotal?.toFixed(2) || selectedOrder.totalAmount.toFixed(2)}</span>
                  </div>
                  {selectedOrder.taxAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Taxes & Charges</span>
                      <span>₹{selectedOrder.taxAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {selectedOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Discount</span>
                      <span>-₹{selectedOrder.discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-[#1B2A4A] pt-2 border-t border-slate-200">
                    <span>Total Paid</span>
                    <span>₹{selectedOrder.totalAmount.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      openPrint(selectedOrder, "BILL");
                      setSelectedOrder(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Print Bill
                  </button>
                  {kitchenCaps.supportsKotPrint && (
                    <button
                      onClick={() => {
                        openPrint(selectedOrder, "KOT");
                        setSelectedOrder(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1B2A4A] hover:bg-black text-white text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-emerald-400" />
                      Print KOT
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </TModal>

        {/* ── Printable Thermal KOT Slip Modal ── */}
        {printingKOT && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPrintingKOT(null);
            }}
          >
            <ThermalKOT
              order={printingKOT}
              autoPrint={true}
              isCancellation={printingKOT.status === "CANCELLED"}
              onClose={() => setPrintingKOT(null)}
            />
          </div>
        )}

        {/* ── Printable Thermal Receipt Modal ── */}
        {printingOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-100 max-w-md w-full">
              <ThermalReceipt
                order={printingOrder}
                autoPrint={false}
                onClose={() => setPrintingOrder(null)}
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
