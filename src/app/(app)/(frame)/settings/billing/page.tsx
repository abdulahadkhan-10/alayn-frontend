"use client";

import LoadError from "@/components/common/LoadError";
import PageHeader from "@/components/common/PageHeader";
import React, { useState } from "react";
import { useGetBillingHistoryQuery } from "@/redux/slices/subscriptionApiSlice";
import { useGetOutletsQuery } from "@/redux/slices/outletApiSlice";
import SubscriptionRenewModal from "@/components/subscription/SubscriptionRenewModal";
import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import { AGGREGATOR_NAMES, effectivePlan, formatRupees, PLANS, withGst, type Aggregator } from "@/lib/pricing";

const planLabelOf = (sub?: { planCode?: string; planName?: string; aggregators?: string[] }) => {
  if (sub?.planCode?.startsWith("COUPON_")) return sub?.planName || "VIP Access";
  const plan = effectivePlan(sub?.planCode);
  const apps = (sub?.aggregators ?? []).map((a) => AGGREGATOR_NAMES[a as Aggregator] ?? a).join(" + ");
  return apps ? `${PLANS[plan].name} · ${apps}` : PLANS[plan].name;
};

export default function BillingPage() {
  const { data: billingData, isLoading: isBillingLoading, isError: billingFailed, refetch: refetchBilling } = useGetBillingHistoryQuery();
  const { data: outletsData, isLoading: isOutletsLoading, isError: outletsFailed, refetch: refetchOutlets } = useGetOutletsQuery();

  const [selectedOutletForRenew, setSelectedOutletForRenew] = useState<any | null>(null);

  const billingHistory = Array.isArray(billingData) ? billingData : [];
  const outlets = Array.isArray(outletsData) ? outletsData : (outletsData as any)?.data || [];

  const isPromoPlan = (planCode?: string) => planCode?.startsWith("COUPON_");
  const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return (
    <>
      <div className="mx-auto max-w-[1500px] space-y-6 pb-12">
        <PageHeader title="Billing" subtitle="What each outlet's plan costs, and what you have paid." />

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-200 px-5 py-4 text-base font-semibold text-slate-900">Your plans</h2>
          {isOutletsLoading ? (
            <div className="p-5"><Skeleton count={2} height={56} borderRadius={12} /></div>
          ) : outletsFailed && !outletsData ? (
            <div className="p-5"><LoadError what="your plans" onRetry={refetchOutlets} /></div>
          ) : outlets.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">You haven&apos;t added an outlet yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {outlets.map((outlet: any) => {
                const sub = outlet.subscription;
                const ended = !!sub?.currentPeriodEnd && new Date(sub.currentPeriodEnd) < new Date();
                const running = sub?.status === "ACTIVE" && !ended;
                const plan = PLANS[effectivePlan(sub?.planCode)];
                const price = plan.monthly === null
                    ? `${formatRupees(withGst(plan.yearly))} a year with GST`
                    : `${formatRupees(withGst(plan.monthly))} a month or ${formatRupees(withGst(plan.yearly))} a year, with GST`;
                return (
                  <li key={outlet.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                    <div className="min-w-0 flex-1 basis-52">
                      <p className="font-semibold text-slate-900">{outlet.name}</p>
                      <p className="text-sm text-slate-500">{running ? `${planLabelOf(sub)}, until ${dateOf(sub.currentPeriodEnd)}` : ended ? `Plan ended on ${dateOf(sub.currentPeriodEnd)}` : "Not paid yet"}</p>
                    </div>
                    {running && !isPromoPlan(sub.planCode) && <p className="text-sm text-slate-700">{price}</p>}
                    <button
                      type="button"
                      onClick={() => setSelectedOutletForRenew(outlet)}
                      className={`h-10 rounded-xl px-4 text-sm font-semibold ${running ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50" : "bg-[#D3232A] text-white hover:bg-[#b01e23]"}`}
                    >
                      {!running ? (ended ? "Renew" : "Choose plan") : effectivePlan(sub?.planCode) === "ALAYN_BASIC" ? "Upgrade or renew" : "Extend"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <h2 className="border-b border-slate-200 px-5 py-4 text-base font-semibold text-slate-900">Payments</h2>
          {isBillingLoading ? (
            <div className="p-5"><Skeleton count={3} height={48} borderRadius={12} /></div>
          ) : billingFailed && !billingData ? (
            <div className="p-5"><LoadError what="your payments" onRetry={refetchBilling} /></div>
          ) : billingHistory.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {billingHistory.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{item.outletName}</p>
                    <p className="text-sm text-slate-500">{[dateOf(item.paidAt || item.createdAt), item.paymentMethod].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold tabular-nums text-slate-900">₹{item.amountRupees.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    <p className={`text-sm ${item.status === "SUCCESS" ? "text-emerald-700" : item.status === "PENDING" ? "text-amber-800" : "text-red-700"}`}>
                      {item.status === "SUCCESS" ? "Paid" : item.status === "PENDING" ? "Not finished" : "Failed"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <SubscriptionRenewModal
        isOpen={!!selectedOutletForRenew}
        onClose={() => setSelectedOutletForRenew(null)}
        outlet={selectedOutletForRenew}
        onSuccess={() => {
          refetchBilling();
          refetchOutlets();
        }}
      />
    </>
  );
}
