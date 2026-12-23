"use client";

import React from "react";
import { Check, Lock } from "lucide-react";
import { formatRupees, PlanCode, PLANS } from "@/lib/pricing";
import type { PlanChoice } from "./SubscriptionMonthSelector";

const FEATURES: Record<PlanCode, string[]> = {
  ALAYN_BASIC: [
    "POS, table QR & kitchen display",
    "Inventory, POs & waste tracking",
    "Reports, staff logins & daily AI",
    "Quickii direct link (coming soon)",
  ],
  ALAYN_PRO: [
    "Everything in Basic",
    "Shifts, attendance & leave",
    "Full AI: stock, staff & forecasts",
    "Swiggy & Zomato (coming soon)",
  ],
};

interface PlanPickerProps {
  value: PlanChoice;
  onChange: (choice: PlanChoice) => void;
  /** The outlet's current plan while it is active: shown as "Current", and Basic can't be picked from Pro */
  currentPlan?: PlanCode | null;
  /** On free coupon access, which has every Pro feature: says that Basic's limits apply straight away */
  freeAccess?: boolean;
  disabled?: boolean;
}

/** Basic or Pro */
export default function PlanPicker({
  value,
  onChange,
  currentPlan = null,
  freeAccess = false,
  disabled = false,
}: PlanPickerProps) {
  const pick = (planCode: PlanCode) => {
    if (disabled || planCode === value.planCode) return;
    onChange({ planCode });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {(Object.keys(PLANS) as PlanCode[]).map((code) => {
          const plan = PLANS[code];
          const selected = value.planCode === code;
          const locked = currentPlan === "ALAYN_PRO" && code === "ALAYN_BASIC";
          return (
            <button
              key={code}
              type="button"
              disabled={disabled || locked}
              onClick={() => pick(code)}
              aria-pressed={selected}
              className={`relative flex flex-col text-left rounded-xl border p-3.5 transition-colors duration-150 ${
                selected
                  ? "border-slate-900 ring-1 ring-slate-900 bg-slate-50/40"
                  : "border-slate-200 bg-white hover:border-slate-300"
              } ${disabled || locked ? "opacity-55 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">{plan.name}</span>
                  {currentPlan === code && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      Current
                    </span>
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {selected && <Check className="h-2.5 w-2.5 stroke-[2.75]" />}
                </span>
              </div>

              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {plan.monthly === null ? (
                  <>
                    <span className="font-semibold text-slate-900">{formatRupees(plan.yearly)}</span>/yr
                    <span className="mx-1 text-slate-300">·</span>
                    <span>yearly only</span>
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-slate-900">{formatRupees(plan.monthly)}</span>/mo
                    <span className="mx-1 text-slate-300">·</span>
                    <span>{formatRupees(plan.yearly)}/yr</span>
                  </>
                )}
                <span className="text-slate-400"> + GST</span>
              </p>

              <ul className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1">
                {FEATURES[code].map((f) => (
                  <li key={f} className="flex items-start gap-1.5 text-[11.5px] leading-snug text-slate-600">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-slate-400 stroke-[2]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {freeAccess && code === "ALAYN_BASIC" && (
                <p className="mt-2.5 text-[10.5px] font-medium text-slate-500">
                  Your free days are added on. Shifts, attendance and full AI stop when you pay.
                </p>
              )}

              {locked && (
                <p className="mt-2.5 flex items-center gap-1 text-[10.5px] font-medium text-slate-500">
                  <Lock className="h-3 w-3 shrink-0" /> Available after current Pro period ends
                </p>
              )}
            </button>
          );
        })}
    </div>
  );
}
