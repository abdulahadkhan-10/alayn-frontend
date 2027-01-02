"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BellRing } from "lucide-react";
import { APP_META } from "@/lib/appOrder";
import { FieldScene } from "../motion/GlobalField";
import { Assemble } from "../motion/primitives";

// A still copy of AppOrderAlerts, the alert owners see when an order arrives. Names only: no Swiggy
// or Zomato logos until we have written permission to use them.
const ORDERS = [
  {
    app: "SWIGGY",
    number: "#4821",
    timeLeft: "2:38",
    items: [["2", "Chicken Biryani"], ["1", "Boondi Raita"]],
    total: "₹640.00",
    paid: "Paid online",
  },
  {
    app: "ZOMATO",
    number: "#7316",
    timeLeft: "2:54",
    items: [["1", "Paneer Tikka Roll"], ["2", "Masala Chai"]],
    total: "₹310.00",
    paid: "Cash on delivery",
  },
] as const;

function OrderCard({ order }: { order: (typeof ORDERS)[number] }) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-base font-bold text-[#1B2A4A]">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${APP_META[order.app].dot}`} />
            {APP_META[order.app].label} order
          </p>
          <p className="mt-0.5 text-xs text-slate-600">{order.number}</p>
        </div>
        <p className="text-right text-xl font-bold leading-none tabular-nums text-[#1B2A4A]">
          {order.timeLeft}
          <span className="mt-1 block text-[11px] font-medium text-slate-600">left to answer</span>
        </p>
      </div>
      <ul className="space-y-1 text-sm text-slate-800">
        {order.items.map(([quantity, name]) => (
          <li key={name}>
            <span className="font-bold tabular-nums">{quantity} ×</span> {name}
          </li>
        ))}
      </ul>
      <p className="text-sm font-semibold text-[#1B2A4A]">
        {order.total} <span className="font-medium text-slate-600">· {order.paid}</span>
      </p>
      <div className="mt-auto flex gap-2 text-sm font-bold">
        <span className="flex h-11 items-center rounded-xl border border-rose-200 px-4 text-rose-800">Reject</span>
        <span className="flex h-11 flex-1 items-center justify-center rounded-xl bg-emerald-700 text-white">Accept</span>
      </div>
    </div>
  );
}

export default function DeliveryAppsScene() {
  return (
    <FieldScene
      id="delivery-apps"
      domId="scene-delivery-apps"
      chaos={0}
      sync={0.3}
      presence={0.8}
      className="landing-section py-16 sm:py-28"
      style={{ background: "var(--cream-light)" }}
      ariaLabel="Swiggy and Zomato orders"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <Assemble className="lg:col-span-5">
          <h2
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              fontWeight: 800,
              fontSize: "clamp(2rem, 4.6vw, 3.25rem)",
              lineHeight: 1.12,
              letterSpacing: "-0.015em",
              textWrap: "balance",
              color: "var(--espresso)",
              marginBottom: "20px",
            }}
          >
            Swiggy and Zomato orders,{" "}
            <em style={{ fontStyle: "italic", color: "var(--amber)", fontWeight: 400 }}>straight to your kitchen.</em>
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-[var(--muted)] sm:text-base">
            Accept orders, mark items sold out and update your menu from Alayn, on the same screen as your dine-in and
            counter bills.
          </p>
          <p className="mt-6 text-sm font-semibold text-[var(--espresso)] sm:text-base">
            Included in Alayn Pro, with no extra charge from Alayn.
          </p>
          <Link
            href="/pricing"
            className="group mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--amber)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--amber)] sm:text-base"
          >
            See the Pro plan
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </Assemble>

        <div className="lg:col-span-7">
          <div
            role="img"
            aria-label="Example of the Alayn screen with one Swiggy order and one Zomato order, each with its items, total, time left to answer, and Reject and Accept buttons."
            className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-[0_24px_48px_-28px_rgba(27,42,74,0.35)] sm:p-6"
          >
            <p className="mb-3 flex items-center gap-2 text-sm font-bold text-[#1B2A4A]">
              <BellRing className="h-4 w-4 text-amber-700" />
              2 new orders are waiting for you
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {ORDERS.map((order, i) => (
                <Assemble key={order.app} delay={0.1 + i * 0.45}>
                  <OrderCard order={order} />
                </Assemble>
              ))}
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-[var(--muted)]">Example orders. Items and amounts are illustrative.</p>
        </div>
      </div>
    </FieldScene>
  );
}
