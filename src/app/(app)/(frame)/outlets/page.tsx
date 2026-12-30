"use client";

import { askConfirm } from "@/components/common/ConfirmDialog";
import LoadError from "@/components/common/LoadError";
import React, { useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import Link from "next/link";
import { useAppSelector } from "@/redux/store/hooks";
import { useGetOutletsQuery, useDeleteOutletMutation } from "@/redux/slices/outletApiSlice";
import { useBranch } from "@/lib/BranchContext";
import SubscriptionRenewModal from "@/components/subscription/SubscriptionRenewModal";
import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import { effectivePlan, PLANS } from "@/lib/pricing";

const planLabel = (planCode: string) => PLANS[effectivePlan(planCode)].name;

export default function OutletsLedgerPage() {
  const user = useAppSelector((state) => state.auth.user);
  const { data: outletsData, isLoading, isError, isFetching, refetch } = useGetOutletsQuery();
  const { activeBranch, setActiveBranch, refreshBranches } = useBranch();
  const [deleteOutlet, { isLoading: isDeletingOutlet }] = useDeleteOutletMutation();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOutletForRenew, setSelectedOutletForRenew] = useState<any | null>(null);

  const userRole = user?.role || "BUSINESS_OWNER";
  const isAuthorized = userRole === "BUSINESS_OWNER" || userRole === "SUPER_ADMIN";

  const outlets = (outletsData as any)?.data || (Array.isArray(outletsData) ? outletsData : []);

  const filteredOutlets = (outlets as any[]).filter((item) => {
    const query = searchQuery.toLowerCase();
    return (
      item.name?.toLowerCase().includes(query) ||
      item.city?.toLowerCase().includes(query) ||
      item.address?.toLowerCase().includes(query) ||
      item.state?.toLowerCase().includes(query)
    );
  });

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Only the owner can open this page</h1>
        <Link href="/dashboard" className="mt-5 inline-flex h-10 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800">Go to Overview</Link>
      </div>
    );
  }

  const calculateDaysRemaining = (endStr?: string) => {
    if (!endStr) return 0;
    const end = new Date(endStr).getTime();
    const now = Date.now();
    return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
  };

  return (
    <>
      <div className="mx-auto max-w-[1500px] space-y-6 pb-12">
        <PageHeader
          title="Locations"
          subtitle="Your outlets and when their plans end."
          actions={
            <>
              <Link href="/settings/billing" className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Billing
              </Link>
              <Link href="/outlets/create" className="inline-flex h-10 items-center rounded-xl bg-[#D3232A] px-4 text-sm font-semibold text-white hover:bg-[#b01e23]">
                Add outlet
              </Link>
            </>
          }
        />

        {isLoading ? (
          <Skeleton count={3} height={84} borderRadius={16} />
        ) : isError && !outletsData ? (
          <LoadError what="your outlets" onRetry={refetch} busy={isFetching} />
        ) : (
          <>
            {outlets.length > 5 && (
              <input
                type="search"
                aria-label="Find an outlet"
                placeholder="Find an outlet"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-slate-900 focus:outline-none sm:w-80"
              />
            )}
            {filteredOutlets.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center text-sm text-slate-500">
                {searchQuery ? "No outlet matches your search." : "You haven't added an outlet yet."}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {filteredOutlets.map((outlet: any) => {
                  const sub = outlet.subscription;
                  const ended = sub?.status === "EXPIRED" || (sub?.currentPeriodEnd && new Date(sub.currentPeriodEnd) < new Date());
                  const running = sub?.status === "ACTIVE" && !ended;
                  const daysLeft = calculateDaysRemaining(sub?.currentPeriodEnd);
                  const endDate = sub?.currentPeriodEnd && new Date(sub.currentPeriodEnd).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
                  return (
                    <li key={outlet.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                      <div className="min-w-0 flex-1 basis-60">
                        <p className="font-semibold text-slate-900">
                          {outlet.name}
                          {activeBranch?.id === outlet.id && <span className="ml-2 text-sm font-normal text-slate-500">You are here</span>}
                        </p>
                        <p className="truncate text-sm text-slate-500">{[outlet.address, outlet.city].filter(Boolean).join(", ")}</p>
                      </div>
                      <div className="w-56 text-sm">
                        <p className={`font-medium ${running ? "text-slate-900" : "text-red-700"}`}>
                          {running ? (sub.planCode?.startsWith("COUPON_") ? "Free" : planLabel(sub.planCode)) : ended ? "Plan ended" : "Not paid yet"}
                        </p>
                        <p className={running && daysLeft <= 7 ? "text-amber-800" : "text-slate-500"}>
                          {running ? `Until ${endDate}${daysLeft <= 30 ? `, ${daysLeft} day${daysLeft === 1 ? "" : "s"} left` : ""}` : ended ? `On ${endDate}. Locked until you renew.` : "Locked until you choose a plan."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2 sm:w-60">
                        {!running && !ended && (
                          <button
                            type="button"
                            disabled={isDeletingOutlet}
                            onClick={async () => {
                              if (!(await askConfirm({ title: `Delete ${outlet.name}?`, message: "This cannot be undone.", confirmLabel: "Delete outlet" }))) return;
                              try {
                                await deleteOutlet(outlet.id).unwrap();
                                await refreshBranches();
                                refetch();
                              } catch {
                                // The app-wide message already says what went wrong
                              }
                            }}
                            className="h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                        {running && activeBranch?.id !== outlet.id && (
                          <button type="button" onClick={() => setActiveBranch(outlet)} className="h-10 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                            Switch to this
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedOutletForRenew(outlet)}
                          className={`h-10 rounded-xl px-4 text-sm font-semibold ${running ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "bg-[#D3232A] text-white hover:bg-[#b01e23]"}`}
                        >
                          {running ? "Extend" : ended ? "Renew" : "Choose plan"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      <SubscriptionRenewModal
        isOpen={!!selectedOutletForRenew}
        onClose={() => setSelectedOutletForRenew(null)}
        outlet={selectedOutletForRenew}
        onSuccess={() => {
          refetch();
          refreshBranches();
        }}
      />
    </>
  );
}
