"use client";

import LoadError from "@/components/common/LoadError";
import { apiErrorMessage } from "@/lib/apiError";
import { useTabsPill } from "@/lib/useTabsPill";
import { TModal } from "@/components/ui/TModal";
import React, { useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import WorkforceHeaderNav from "./WorkforceHeaderNav";
import WorkforceSkeleton from "./WorkforceSkeleton";
import {
  useGetLeaveRequestsQuery,
  useCreateLeaveRequestMutation,
  useUpdateLeaveStatusMutation,
  useGetEmployeesQuery,
} from "@/redux/slices/employeeApiSlice";
import { CheckCircle2, XCircle, Plus, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useAppSelector } from "@/redux/store/hooks";
import { useBranch } from "@/lib/BranchContext";

const LEAVE_STATUS: Record<string, string> = { REQUESTED: "Waiting", APPROVED: "Approved", REJECTED: "Rejected" };

// Helper YYYY-MM-DD
function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Clean Leave Span Formatter
function formatLeaveSpan(startDateStr: string, endDateStr: string): string {
  if (!startDateStr || !endDateStr) return "—";
  try {
    const sKey = startDateStr.split("T")[0];
    const eKey = endDateStr.split("T")[0];

    const d1 = new Date(sKey);
    const d2 = new Date(eKey);

    const f1 = d1.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    if (sKey === eKey) {
      return `${f1} (1 Day)`;
    }

    const f2 = d2.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    return `${f1} – ${f2} (${diffDays} Days)`;
  } catch {
    return `${startDateStr.split("T")[0]} to ${endDateStr.split("T")[0]}`;
  }
}

export default function LeaveApprovalsPage() {
  const { activeBranch } = useBranch();
  const outletId = activeBranch?.id === "all" ? undefined : activeBranch?.id;

  const user = useAppSelector((state) => state.auth.user);
  const isManagerOrOwner =
    user?.role === "BUSINESS_OWNER" ||
    user?.role === "MANAGER" ||
    user?.role === "SUPER_ADMIN";

  const { data: leaveApiData, isLoading: isLeavesLoading, isError, isFetching, refetch } = useGetLeaveRequestsQuery(outletId ? { outletId } : undefined);
  const { data: empApiData } = useGetEmployeesQuery(outletId ? { outletId } : undefined);
  const [createLeaveRequest, { isLoading: isSubmitting }] = useCreateLeaveRequestMutation();
  const [updateLeaveStatus, { isLoading: isUpdating }] = useUpdateLeaveStatusMutation();

  const leaves = leaveApiData?.data || [];
  const employees = empApiData?.data || [];

  const todayStr = toDateString(new Date());

  const [viewMode, setViewMode] = useState<"calendar" | "table">("calendar");
  const [calendarDate, setCalendarDate] = useState<Date>(new Date());
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedLeaveDetail, setSelectedLeaveDetail] = useState<any>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [leaveForm, setLeaveForm] = useState({
    employeeId: "",
    startDate: todayStr,
    endDate: todayStr,
    reason: "",
  });

  const currentEmployee = React.useMemo(() => {
    return employees.find(
      (e: any) => e.userId === user?.id || (user?.email && e.email === user?.email)
    );
  }, [employees, user]);

  React.useEffect(() => {
    if (showCreateModal && currentEmployee) {
      setLeaveForm((prev) => ({ ...prev, employeeId: currentEmployee.id }));
    }
  }, [showCreateModal, currentEmployee]);

  // Anyone with an employee profile can apply (managers too); their requests go to a higher role.
  const canApplyForLeave = !isManagerOrOwner || !!currentEmployee;

  // Mirrors backend rules: nobody decides their own leave; managers decide Staff/Kitchen leave only.
  const canDecideLeave = (leave: { status?: string; employee?: { userId?: string | null; role?: string } } | null) =>
    !!leave &&
    isManagerOrOwner &&
    leave.status === "REQUESTED" &&
    leave.employee?.userId !== user?.id &&
    (user?.role !== "MANAGER" || ["STAFF", "KITCHEN"].includes(leave.employee?.role || ""));

  const userLeaves = React.useMemo(() => {
    if (!isManagerOrOwner) {
      return leaves.filter((l: any) => {
        if (!currentEmployee && !user) return false;
        return (
          l.employeeId === currentEmployee?.id ||
          l.employee?.id === currentEmployee?.id ||
          l.employee?.userId === user?.id ||
          (user?.email && l.employee?.email === user?.email)
        );
      });
    }
    return leaves;
  }, [leaves, isManagerOrOwner, currentEmployee, user]);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredLeaves = userLeaves.filter(
    (l: any) => statusFilter === "ALL" || l.status === statusFilter
  );
  const viewBarRef = useTabsPill(`${viewMode},${filteredLeaves.length}`);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLeaves.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const paginatedLeaves = React.useMemo(() => {
    return filteredLeaves.slice(startIndex, startIndex + pageSize);
  }, [filteredLeaves, startIndex, pageSize]);

  const waiting = userLeaves.filter(canDecideLeave);

  // Calendar Grid Calculation
  const currentYear = calendarDate.getFullYear();
  const currentMonth = calendarDate.getMonth();

  const monthGridDays = React.useMemo(() => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);

    let startDayOfWeek = firstDay.getDay() - 1; // Mon = 0
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const days: { date: Date; dateStr: string; isCurrentMonth: boolean; dayNum: number; isPast: boolean }[] = [];

    // Prev month padding
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(currentYear, currentMonth, -i);
      const dStr = toDateString(d);
      days.push({
        date: d,
        dateStr: dStr,
        isCurrentMonth: false,
        dayNum: d.getDate(),
        isPast: dStr < todayStr,
      });
    }

    // Current month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(currentYear, currentMonth, i);
      const dStr = toDateString(d);
      days.push({
        date: d,
        dateStr: dStr,
        isCurrentMonth: true,
        dayNum: i,
        isPast: dStr < todayStr,
      });
    }

    // Next month padding
    const targetLength = days.length <= 35 ? 35 : 42;
    const remaining = targetLength - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(currentYear, currentMonth + 1, i);
      const dStr = toDateString(d);
      days.push({
        date: d,
        dateStr: dStr,
        isCurrentMonth: false,
        dayNum: d.getDate(),
        isPast: dStr < todayStr,
      });
    }

    return days;
  }, [currentYear, currentMonth, todayStr]);

  const handlePrevMonth = () => setCalendarDate(new Date(currentYear, currentMonth - 1, 1));
  const handleNextMonth = () => setCalendarDate(new Date(currentYear, currentMonth + 1, 1));
  const handleTodayMonth = () => setCalendarDate(new Date());

  const handleCreateLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (leaveForm.startDate < todayStr) {
      setFeedbackMsg("Cannot apply for leave on past dates.");
      return;
    }
    try {
      const targetEmpId = leaveForm.employeeId || currentEmployee?.id;
      if (!targetEmpId) {
        setFeedbackMsg("Could not find your employee profile. Please contact support.");
        return;
      }
      await createLeaveRequest({ ...leaveForm, employeeId: targetEmpId }).unwrap();
      setFeedbackMsg("Leave request submitted successfully!");
      setShowCreateModal(false);
      setLeaveForm({
        employeeId: "",
        startDate: todayStr,
        endDate: todayStr,
        reason: "",
      });
    } catch (err: any) {
      setFeedbackMsg(apiErrorMessage(err, "Failed to submit leave request"));
    }
  };

  const handleStatusUpdate = async (id: string, status: "APPROVED" | "REJECTED") => {
    try {
      const result = (await updateLeaveStatus({ id, status }).unwrap()) as {
        data?: { removedShiftAssignments?: number };
      };
      const removed = result?.data?.removedShiftAssignments || 0;
      setFeedbackMsg(
        `Leave request ${status.toLowerCase()}!` +
          (removed > 0 ? ` ${removed} assigned shift${removed === 1 ? " was" : "s were"} removed from the schedule for those days.` : "")
      );
      setSelectedLeaveDetail(null);
    } catch (err: any) {
      setFeedbackMsg(apiErrorMessage(err, `Failed to update leave status`));
    }
  };

  // Render Skeleton Loader while API is fetching
  if (isLeavesLoading || (isError && !leaveApiData)) {
    return (
      <>
        <div className="space-y-6">
          <WorkforceHeaderNav />
          {isLeavesLoading ? <WorkforceSkeleton /> : <LoadError what="leave requests" onRetry={refetch} busy={isFetching} />}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="max-w-[1500px] mx-auto space-y-6">
        {/* Header Title */}
        <PageHeader
          title={isManagerOrOwner ? "Leave" : "My leave"}
          subtitle={
            isManagerOrOwner
              ? "Who is off and when. Approved leave also takes them off the schedule."
              : "Ask for days off and see the answer."
          }
          actions={canApplyForLeave ? (
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D3232A] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#b01e23] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ask for leave
            </button>
          ) : undefined}
        />

        {/* Navigation Tabs */}
        <WorkforceHeaderNav />

        {/* Feedback Banner */}
        {feedbackMsg && (
          <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm shadow-xs">
            <span className="font-medium">{feedbackMsg}</span>
            <button aria-label="Close" onClick={() => setFeedbackMsg(null)} className="cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* What needs an answer comes first */}
        {waiting.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <h2 className="border-b border-slate-200 px-5 py-4 text-base font-semibold text-slate-900">Waiting for your answer ({waiting.length})</h2>
            <ul className="divide-y divide-slate-100">
              {waiting.map((l: any) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-semibold text-slate-900">{l.employee?.name || "Staff member"}</p>
                    <p className="text-sm text-slate-600">{formatLeaveSpan(l.startDate, l.endDate)}</p>
                    {l.reason && <p className="mt-0.5 break-words text-sm text-slate-500">{l.reason}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleStatusUpdate(l.id, "REJECTED")} disabled={isUpdating} className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Reject</button>
                    <button type="button" onClick={() => handleStatusUpdate(l.id, "APPROVED")} disabled={isUpdating} className="h-10 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">Approve</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* View Mode & Filter Control Bar */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* View Mode Toggle */}
            <div ref={viewBarRef} role="group" aria-label="Leave view" className="relative flex items-center bg-slate-100/80 p-1 rounded-xl border border-slate-200/80">
              <span className="t-tabs-pill shadow-xs" aria-hidden="true" />
              <button
                aria-pressed={viewMode === "calendar"}
                onClick={() => setViewMode("calendar")}
                className={`relative z-[1] flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  viewMode === "calendar"
                    ? "text-slate-900 font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Calendar
              </button>
              <button
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`relative z-[1] flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  viewMode === "table"
                    ? "text-slate-900 font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                List
              </button>
            </div>

            <select aria-label="Show" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm sm:ml-auto">
              <option value="ALL">All requests</option>
              {Object.entries(LEAVE_STATUS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>

            {/* Calendar Month Navigation */}
            {viewMode === "calendar" && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 bg-slate-50 border border-slate-200/80 rounded-xl p-1">
                  <button aria-label="Previous"
                    onClick={handlePrevMonth}
                    className="p-1.5 text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={handleTodayMonth}
                    className="px-2.5 py-1 text-xs font-bold text-[#D3232A] hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                  <button aria-label="Next"
                    onClick={handleNextMonth}
                    className="p-1.5 text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
                <span className="min-w-[120px] text-center text-sm font-semibold text-slate-900">
                  {calendarDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </span>
              </div>
            )}
          </div>

        </div>

        {/* CALENDAR VIEW GRID */}
        {viewMode === "calendar" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {/* Days of Week Header */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((dayName) => (
                <div key={dayName} className="py-3 text-xs font-bold text-slate-600 uppercase tracking-wider border-r border-slate-200/60 last:border-r-0">
                  {dayName}
                </div>
              ))}
            </div>

            {/* Grid Date Cells */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/60 bg-slate-100/60">
              {monthGridDays.map((dayItem, idx) => {
                const isToday = dayItem.dateStr === todayStr;
                const isPastDate = dayItem.isPast;

                // Leaves overlapping on this day
                const leavesOnDate = filteredLeaves.filter((l: any) => {
                  const s = l.startDate.split("T")[0];
                  const e = l.endDate.split("T")[0];
                  return dayItem.dateStr >= s && dayItem.dateStr <= e;
                });

                return (
                  <div
                    key={idx}
                    className={`min-h-[120px] p-2.5 transition-colors relative flex flex-col justify-between group ${
                      isPastDate
                        ? "bg-slate-50/50 text-slate-400 opacity-70"
                        : !dayItem.isCurrentMonth
                        ? "bg-slate-50/80 text-slate-400"
                        : isToday
                        ? "bg-red-50/40"
                        : "bg-white text-slate-800 hover:bg-slate-50/80"
                    }`}
                  >
                    {/* Top Cell Header */}
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          isToday
                            ? "bg-[#D3232A] text-white shadow-xs"
                            : dayItem.isCurrentMonth
                            ? isPastDate
                              ? "text-slate-400"
                              : "text-slate-800"
                            : "text-slate-400"
                        }`}
                      >
                        {dayItem.dayNum}
                      </span>

                      {/* Click Date to Apply for Leave (Only for Employees on Today & Future Dates) */}
                      {canApplyForLeave && !isPastDate ? (
                        <button
                          onClick={() => {
                            setLeaveForm({
                              employeeId: currentEmployee?.id || "",
                              startDate: dayItem.dateStr,
                              endDate: dayItem.dateStr,
                              reason: "",
                            });
                            setShowCreateModal(true);
                          }}
                          aria-label={`Ask for leave on ${dayItem.dateStr}`}
                          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity p-1 text-[#D3232A] hover:bg-red-100 rounded-md text-[11px] font-semibold flex items-center gap-0.5 cursor-pointer"
                          title="Apply Leave for this date"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span className="hidden lg:inline">Leave</span>
                        </button>
                      ) : null}
                    </div>

                    {/* Cell Body: Leave Pills */}
                    <div className="space-y-1.5 flex-1 overflow-y-auto max-h-[140px] pr-0.5">
                      {leavesOnDate.map((leave: any) => {
                          const isApproved = leave.status === "APPROVED";
                          const isRejected = leave.status === "REJECTED";
                          return (
                            <button
                              type="button"
                              key={leave.id}
                              onClick={() => setSelectedLeaveDetail(leave)}
                              className={`block w-full p-1.5 text-left rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                isApproved
                                  ? "bg-emerald-50 border-emerald-300 text-emerald-900 hover:border-emerald-500"
                                  : isRejected
                                  ? "bg-rose-50 border-rose-300 text-rose-900 hover:border-rose-500"
                                  : "bg-amber-50 border-amber-300 text-amber-900 hover:border-amber-500"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate">{leave.employee?.name || "Staff"}</span>
                                {!isApproved && <span className="hidden shrink-0 font-normal lg:inline">{LEAVE_STATUS[leave.status]}</span>}
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TABLE VIEW */}
        {viewMode === "table" && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-700 uppercase text-xs tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="px-6 py-3.5 font-semibold">Employee</th>
                    <th className="px-6 py-3.5 font-semibold">Days off</th>
                    <th className="px-6 py-3.5 font-semibold">Reason</th>
                    <th className="px-6 py-3.5 font-semibold">Status</th>
                    <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {paginatedLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                        No leave requests found.
                      </td>
                    </tr>
                  ) : (
                    paginatedLeaves.map((l: any) => (
                      <tr key={l.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">
                            {l.employee?.name || "Staff Member"}
                          </div>
                          <div className="text-xs text-slate-400">{l.employee?.role || "Staff"}</div>
                        </td>
                        <td className="px-6 py-4 text-slate-800 font-semibold">
                          {formatLeaveSpan(l.startDate, l.endDate)}
                        </td>
                        <td className="px-6 py-4 text-slate-600 max-w-xs truncate">{l.reason}</td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              l.status === "APPROVED"
                                ? "bg-emerald-100 text-emerald-800"
                                : l.status === "REJECTED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {LEAVE_STATUS[l.status] ?? l.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {isManagerOrOwner ? (
                            canDecideLeave(l) ? (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleStatusUpdate(l.id, "APPROVED")}
                                  disabled={isUpdating}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleStatusUpdate(l.id, "REJECTED")}
                                  disabled={isUpdating}
                                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : l.status === "REQUESTED" ? (
                              // Own leave, or a manager's leave seen by another manager: the owner decides
                              <span className="text-xs text-slate-500 font-medium">Awaiting owner approval</span>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )
                          ) : (
                            <span className="text-xs text-slate-500 font-medium">
                              {l.status === "REQUESTED" ? "Pending Approval" : "Processed"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-3.5 bg-slate-50/80 border-t border-slate-200 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <span>Show</span>
                <select aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#D3232A]"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <span>per page</span>
                <span className="text-slate-300 mx-1">|</span>
                <span>
                  Showing <strong>{filteredLeaves.length > 0 ? startIndex + 1 : 0}</strong> to <strong>{Math.min(startIndex + pageSize, filteredLeaves.length)}</strong> of <strong>{filteredLeaves.length}</strong> leave requests
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button aria-label="Previous"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage === 1}
                  className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-medium">
                  Page {safeCurrentPage} of {totalPages}
                </span>
                <button aria-label="Next"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Leave Detail & Approval Popover */}
        <TModal open={!!selectedLeaveDetail} className="bg-black/50 p-4">
          {selectedLeaveDetail && (
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-full bg-[#D3232A]/10 text-[#D3232A] flex items-center justify-center font-bold text-sm">
                    {selectedLeaveDetail.employee?.name?.[0] || "E"}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{selectedLeaveDetail.employee?.name || "Staff Member"}</h3>
                    <span className="text-[11px] text-slate-500">{selectedLeaveDetail.employee?.role || "Staff"}</span>
                  </div>
                </div>
                <button aria-label="Close" onClick={() => setSelectedLeaveDetail(null)} className="cursor-pointer">
                  <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Days off</span>
                  <span className="font-bold text-slate-900 text-xs">
                    {formatLeaveSpan(selectedLeaveDetail.startDate, selectedLeaveDetail.endDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Current Status</span>
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full text-[10px] ${
                      selectedLeaveDetail.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : selectedLeaveDetail.status === "REJECTED"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {LEAVE_STATUS[selectedLeaveDetail.status] ?? selectedLeaveDetail.status}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="text-slate-500 font-medium block mb-1">Reason:</span>
                  <p className="bg-slate-50/80 p-3 rounded-xl border border-slate-200/80 text-slate-800 text-xs leading-relaxed">
                    {selectedLeaveDetail.reason || "No reason specified."}
                  </p>
                </div>
              </div>

              {canDecideLeave(selectedLeaveDetail) && (
                <div className="pt-3 flex gap-3 border-t border-slate-100">
                  <button
                    onClick={() => handleStatusUpdate(selectedLeaveDetail.id, "APPROVED")}
                    disabled={isUpdating}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Leave
                  </button>
                  <button
                    onClick={() => handleStatusUpdate(selectedLeaveDetail.id, "REJECTED")}
                    disabled={isUpdating}
                    className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Leave
                  </button>
                </div>
              )}
            </div>
          )}
        </TModal>

        {/* Modal: Request Leave */}
        <TModal open={showCreateModal} className="bg-black/50 p-4">
          {showCreateModal && (
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
                <h3 className="text-lg font-bold text-slate-900">Ask for leave</h3>
                <button aria-label="Close" onClick={() => setShowCreateModal(false)} className="cursor-pointer">
                  <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
                </button>
              </div>
              <form onSubmit={handleCreateLeaveSubmit} className="p-6 space-y-4">
                {isManagerOrOwner && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Select Employee
                    </label>
                    <select aria-label="Select Employee"
                      required
                      value={leaveForm.employeeId}
                      onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                    >
                      <option value="">-- Choose Employee --</option>
                      {employees.map((e: any) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Start Date
                    </label>
                    <input aria-label="Start Date"
                      type="date"
                      required
                      min={todayStr}
                      value={leaveForm.startDate}
                      onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      End Date
                    </label>
                    <input aria-label="End Date"
                      type="date"
                      required
                      min={leaveForm.startDate || todayStr}
                      value={leaveForm.endDate}
                      onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Reason for Leave
                  </label>
                  <textarea
                    required
                    rows={3}
                    aria-label="Reason for leave"
                    value={leaveForm.reason}
                    onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#D3232A]"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 text-sm font-bold text-white bg-[#D3232A] hover:bg-[#b01e23] rounded-xl shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? "Sending…" : "Send request"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </TModal>
      </div>
    </>
  );
}
