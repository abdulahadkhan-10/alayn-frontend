"use client";

import { useState } from "react";
import { effectivePlan, upgradeCredit, type PlanCode } from "@/lib/pricing";
import type { PlanChoice } from "./SubscriptionMonthSelector";

interface CheckoutSubscription {
  status?: string;
  planCode?: string;
  currentPeriodEnd?: string;
}

/**
 * The plan being bought for an outlet, starting from the plan it had. Renewing the same plan adds
 * months after the current end; changing plan while active starts now, with the
 * days left credited. During free coupon access either plan can be bought, and it is added after the
 * free days. Starts over when `outletId` changes.
 */
export function usePlanCheckout(subscription: CheckoutSubscription | null | undefined, outletId?: string, preferPlan?: PlanCode) {
  const isActive =
    subscription?.status === "ACTIVE" &&
    (!subscription.currentPeriodEnd || new Date(subscription.currentPeriodEnd) > new Date());
  const lastPlan: PlanCode | null = subscription?.planCode ? effectivePlan(subscription.planCode) : null;

  const first = (): PlanChoice => ({ planCode: preferPlan ?? lastPlan ?? "ALAYN_PRO" });
  const [state, setState] = useState(() => ({ outletId, plan: first() }));
  if (state.outletId !== outletId) setState({ outletId, plan: first() });
  const plan = state.outletId === outletId ? state.plan : first();
  const setPlan = (next: PlanChoice) => setState({ outletId, plan: next });

  const freeAccess = isActive && !!subscription?.planCode?.startsWith("COUPON_");
  const currentPlan = isActive && !freeAccess ? lastPlan : null;
  const changing = !!currentPlan && plan.planCode !== currentPlan;
  const creditRupees = changing ? upgradeCredit(subscription?.planCode, subscription?.currentPeriodEnd) : 0;

  return { plan, setPlan, currentPlan, freeAccess, changing, creditRupees };
}
