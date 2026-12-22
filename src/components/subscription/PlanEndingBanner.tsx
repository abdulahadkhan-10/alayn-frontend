"use client";

import React, { useState } from "react";
import { CalendarClock } from "lucide-react";
import { useAppSelector } from "@/redux/store/hooks";
import { isBranchSubscribed, useBranch, type Branch } from "@/lib/BranchContext";
import SubscriptionRenewModal from "./SubscriptionRenewModal";

const SHOW_FROM_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
const endOf = (branch: Branch) => new Date(branch.subscription!.currentPeriodEnd!).getTime();

/** Tells owners when an outlet's plan or free access ends within 10 days, soonest outlet first. */
export default function PlanEndingBanner() {
  const role = useAppSelector((state) => state.auth.user?.role);
  const { branches, refreshBranches } = useBranch();
  // Kept here, not taken from the list: paying removes the banner, but the modal must still show its success step
  const [payingFor, setPayingFor] = useState<Branch | null>(null);

  if (role !== "BUSINESS_OWNER") return null;

  const limit = new Date().getTime() + SHOW_FROM_DAYS * DAY_MS;
  const ending = branches
    .filter((b) => isBranchSubscribed(b) && b.subscription?.currentPeriodEnd && endOf(b) <= limit)
    .sort((a, b) => endOf(a) - endOf(b));
  const next = ending[0];
  const isFree = !!next?.subscription?.planCode?.startsWith("COUPON_");
  const others = ending.length - 1;

  return (
    <>
      {next && (
        <section
          aria-label="Plan ending soon"
          className="shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-amber-50 border-b border-amber-200 px-4 py-2.5 sm:px-6 lg:px-8"
        >
          <p className="flex flex-1 basis-72 items-start gap-2 text-sm text-[#1B2A4A]">
            <CalendarClock className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              <strong className="font-semibold">
                {isFree ? "Free access" : "Your plan"} for {next.name} ends on{" "}
                {new Date(endOf(next)).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "numeric",
                  month: "short",
                  hour: "numeric",
                  minute: "2-digit",
                })}
                .
              </strong>{" "}
              {isFree ? "Choose a plan now and your free days are added to it." : "Choose a plan to keep using Alayn."}
              {others > 0 && ` ${others} more ${others === 1 ? "outlet ends" : "outlets end"} soon.`}
            </span>
          </p>
          <button
            type="button"
            onClick={() => setPayingFor(next)}
            className="shrink-0 rounded-lg bg-[#1B2A4A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#24365c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A] transition-colors cursor-pointer"
          >
            See plans
          </button>
        </section>
      )}
      <SubscriptionRenewModal
        isOpen={!!payingFor}
        onClose={() => setPayingFor(null)}
        outlet={payingFor}
        onSuccess={() => void refreshBranches()}
      />
    </>
  );
}
