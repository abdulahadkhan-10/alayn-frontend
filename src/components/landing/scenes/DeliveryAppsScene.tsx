"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, MotionConfig, useInView } from "framer-motion";
import { ArrowRight, BellRing, Check, Clock } from "lucide-react";
import { APP_META } from "@/lib/appOrder";
import { FieldScene } from "../motion/GlobalField";
import { Assemble } from "../motion/primitives";

/**
 * The kitchen pass: the real Kitchen Dispatch board on the wall, a packed order on the counter.
 * The visitor accepts a waiting Zomato order and it joins the board, as it does in the app.
 * App orders reach the kitchen screen; they don't print by themselves, so nothing prints here.
 * Names only: no Swiggy or Zomato logos until we have written permission to use them.
 */

const MONO = "var(--font-geist-mono), ui-monospace, monospace";
const SECONDS_LEFT = 174;

type Item = [quantity: number, name: string, nonVeg?: boolean];
const ZOMATO_ITEMS: Item[] = [
  [1, "Paneer Tikka Roll"],
  [2, "Masala Chai"],
];
const SWIGGY_ITEMS: Item[] = [
  [2, "Chicken Biryani", true],
  [1, "Boondi Raita"],
];
const TABLE_ITEMS: Item[] = [
  [2, "Paneer Tikka"],
  [4, "Butter Naan"],
  [1, "Dal Makhani"],
];

function FoodMark({ nonVeg }: { nonVeg?: boolean }) {
  const colour = nonVeg ? "#B91C1C" : "#047857";
  return (
    <svg viewBox="0 0 16 16" className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#fff" stroke={colour} strokeWidth="1.5" />
      {nonVeg ? <path d="M8 4.2 12 11.5H4Z" fill={colour} /> : <circle cx="8" cy="8" r="3.4" fill={colour} />}
    </svg>
  );
}

function Ticket({
  place,
  waited,
  rider,
  items,
  button,
  buttonClass,
}: {
  place: string;
  waited: string;
  rider?: string;
  items: Item[];
  button: string;
  buttonClass: string;
}) {
  const slow = parseInt(waited, 10) >= 10;
  return (
    <div className="rounded-xl border border-slate-300 bg-white p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="whitespace-nowrap text-lg font-bold leading-tight">{place}</p>
        <span
          className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[13px] font-bold tabular-nums ${
            slow ? "border-amber-300 bg-amber-100 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {waited}
        </span>
      </div>
      {rider && <p className="mt-0.5 text-sm font-semibold text-emerald-800">{rider}</p>}
      <ul className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2.5">
        {items.map(([quantity, name, nonVeg]) => (
          <li key={name} className="flex items-start gap-2 text-[15px] font-semibold leading-snug text-slate-900">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-[#1B2A4A] text-sm font-bold text-white tabular-nums">
              {quantity}
            </span>
            <FoodMark nonVeg={nonVeg} />
            <span className="pt-0.5">{name}</span>
          </li>
        ))}
      </ul>
      <p className={`mt-3 flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-bold ${buttonClass}`}>
        {button}
        <ArrowRight className="h-4 w-4" />
      </p>
    </div>
  );
}

function Column({
  title,
  count,
  className = "",
  children,
}: {
  title: string;
  count: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 rounded-xl border border-slate-300 bg-slate-200 p-3 sm:flex-1 ${className}`}>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-base font-bold">{title}</p>
        <span className="min-w-7 rounded-full border border-slate-300 bg-white px-2 text-center text-sm font-bold tabular-nums">
          {count}
        </span>
      </div>
      {children}
    </div>
  );
}

function KitchenScreen() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_LEFT);
  const [pressed, setPressed] = useState(false);
  // Out of time counts as accepted, as in the app
  const accepted = pressed || secondsLeft === 0;

  useEffect(() => {
    if (!inView || accepted) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [inView, accepted]);

  const press = () => {
    setPressed(!accepted);
    if (accepted) setSecondsLeft(SECONDS_LEFT);
  };

  return (
    <div
      ref={ref}
      className="rounded-t-[28px] p-2.5 pb-0 sm:p-3 sm:pb-0 lg:ml-[21%]"
      style={{
        background: "linear-gradient(160deg, #3a3f4a 0%, #16181d 60%)",
        boxShadow: "0 40px 80px -30px rgba(27,42,74,0.55), inset 0 0 0 1px rgba(255,255,255,0.08)",
      }}
    >
      <div className="flex overflow-hidden rounded-t-[18px] bg-[#F1F5F9] text-[#1B2A4A]">
        {/* The app's navy side menu; the bag stands in front of it */}
        <div aria-hidden="true" className="hidden w-[76px] shrink-0 bg-[#1B2A4A] pt-4 lg:block">
          <span className="relative mx-auto block h-8 w-8 rounded-lg bg-white">
            <Image src="/justlogo.png" alt="" fill sizes="32px" className="object-contain p-1.5" />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={`border-b p-3 transition-colors duration-500 sm:p-4 ${accepted ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}
          >
            <p role="status" className="mb-3 flex items-center gap-2 text-sm font-bold">
              {accepted ? (
                <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              ) : (
                <BellRing className="h-4 w-4 text-amber-700" aria-hidden="true" />
              )}
              {accepted ? "Zomato #7316 is in the kitchen" : "1 new order is waiting for you"}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <div className="h-[132px] min-w-0 sm:h-[84px] sm:flex-1">
                {accepted ? (
                  <div className="flex h-full items-center rounded-xl border border-dashed border-emerald-300 px-4 text-sm font-medium text-emerald-900">
                    The cooks can see it now, next to your table orders.
                  </div>
                ) : (
                  <motion.div
                    layout="position"
                    layoutId="zomato-order"
                    className="flex h-full flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3"
                  >
                    <div>
                      <p className="flex items-center gap-2 text-lg font-bold leading-tight">
                        <span className={`h-2.5 w-2.5 rounded-full ${APP_META.ZOMATO.dot}`} />
                        Zomato order
                      </p>
                      <p className="mt-0.5 text-sm text-slate-600">#7316</p>
                    </div>
                    <p className="order-last w-full text-sm leading-snug text-slate-800 sm:order-none sm:w-auto">
                      {ZOMATO_ITEMS.map(([quantity, name]) => (
                        <span key={name} className="block">
                          <b className="tabular-nums">{quantity} ×</b> {name}
                        </span>
                      ))}
                    </p>
                    <p className="text-right text-[2rem] font-bold leading-none tabular-nums">
                      {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                      <span className="mt-1 block text-[11px] font-medium text-slate-600">left to answer</span>
                    </p>
                  </motion.div>
                )}
              </div>
              <button
                type="button"
                onClick={press}
                className={`h-14 shrink-0 cursor-pointer rounded-xl text-base font-bold transition-colors duration-200 active:scale-[0.98] sm:h-auto sm:w-40 ${
                  accepted
                    ? "border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100"
                    : "bg-emerald-700 text-white hover:bg-emerald-800"
                }`}
              >
                {accepted ? "Show me again" : "Accept"}
              </button>
            </div>
          </div>

          <div aria-hidden="true" className="flex flex-col gap-3 p-3 pb-0 sm:flex-row sm:p-4 sm:pb-0">
            <Column title="New orders" count={accepted ? 1 : 0}>
              {accepted ? (
                <motion.div layout="position" layoutId="zomato-order" className="relative z-10">
                  <Ticket
                    place="Zomato #7316"
                    waited="00:04"
                    items={ZOMATO_ITEMS}
                    button="Start prep"
                    buttonClass="bg-[#1B2A4A] text-white"
                  />
                </motion.div>
              ) : (
                <p className="flex h-[182px] items-center justify-center text-[15px] text-slate-600">No new orders</p>
              )}
            </Column>
            <Column title="Preparing" count={1} className="hidden xl:block">
              <Ticket
                place="Table 4"
                waited="06:12"
                items={TABLE_ITEMS}
                button="Mark ready"
                buttonClass="bg-amber-400 text-[#1B2A4A]"
              />
            </Column>
            {/* Below lg the packed bag itself stands in this column, so its ticket makes room */}
            <Column title="Ready" count={1} className="pb-[328px] sm:pb-[440px] lg:pb-40">
              <div className="hidden lg:block">
                <Ticket
                  place="Swiggy #4821"
                  waited="14:38"
                  rider="Ravi is here"
                  items={SWIGGY_ITEMS}
                  button="Given to rider"
                  buttonClass="bg-emerald-700 text-white"
                />
              </div>
            </Column>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The packed Swiggy order. The bill is live text laid over the blank one in the photo. */
function PackedOrder() {
  return (
    <div
      aria-hidden="true"
      className="absolute bottom-7 left-7 z-20 w-[204px] sm:left-auto sm:right-[9%] sm:w-[280px] lg:-left-4 lg:right-auto lg:w-[336px]"
      style={{ containerType: "inline-size" }}
    >
      <div className="absolute -bottom-2 left-[2%] right-[-6%] h-10 rounded-[50%] bg-[#1B2A4A]/45 blur-xl" />
      <div className="relative">
        <Image
          src="/delivery-bag.webp"
          alt=""
          width={760}
          height={1105}
          sizes="336px"
          className="h-auto w-full"
          style={{ filter: "drop-shadow(12px 8px 16px rgba(27,42,74,0.28))" }}
        />
        <div
          className="absolute left-[27.5%] top-[14.5%] w-[36%] leading-[1.35] text-[#1B2A4A]"
          style={{
            fontFamily: MONO,
            fontSize: "3.3cqw",
            transform: "skewX(-5deg) rotate(1.6deg)",
            transformOrigin: "0 0",
          }}
        >
          <p style={{ fontSize: "8.8cqw", lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.03em" }}>
            Swiggy
            <br />
            #4821
          </p>
          <div className="my-[6%] border-t border-dashed border-[#1B2A4A]/40" />
          {SWIGGY_ITEMS.map(([quantity, name]) => (
            <p key={name}>
              {quantity}× {name}
            </p>
          ))}
          <div className="my-[6%] border-t border-dashed border-[#1B2A4A]/40" />
          <p className="font-bold">₹640.00</p>
          <p>Paid online</p>
        </div>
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
      className="relative overflow-hidden pt-20 sm:pt-24"
      style={{ background: "linear-gradient(180deg, #F4F5F8 0%, #F4F5F8 45%, #DDE2EA 100%)" }}
      ariaLabel="Swiggy and Zomato orders"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <Assemble>
          <h2
            style={{
              fontFamily: "var(--font-playfair), Georgia, serif",
              fontWeight: 800,
              fontSize: "clamp(2.5rem, 6.2vw, 5.25rem)",
              lineHeight: 1.02,
              letterSpacing: "-0.025em",
              textWrap: "balance",
              color: "var(--espresso)",
            }}
          >
            Swiggy and Zomato orders,{" "}
            <em className="lg:block" style={{ fontStyle: "italic", color: "var(--amber)", fontWeight: 400 }}>
              straight to your kitchen.
            </em>
          </h2>
          <div className="mt-6 flex flex-col gap-4 sm:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
            <p className="max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
              Press Accept and the order joins your table orders on the kitchen screen. Mark items sold out and update
              your menu from Alayn too.
            </p>
            <p className="shrink-0 text-base text-[var(--espresso)]">
              Included in Alayn Pro, with no extra charge from Alayn.{" "}
              <Link
                href="/pricing"
                className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap font-semibold text-[var(--amber)] underline-offset-4 hover:underline sm:min-h-0"
              >
                See the Pro plan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </Assemble>

        <div className="relative mt-10 sm:mt-12">
          <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 170, damping: 24 }}>
            <KitchenScreen />
          </MotionConfig>
          <PackedOrder />
        </div>
      </div>

      {/* Steel counter: hides the foot of the screen, and the bag stands on it */}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 z-10 bg-[#DDE2E9]">
        <div
          className="h-[92px]"
          style={{
            background:
              "repeating-linear-gradient(90deg, rgba(27,42,74,0.025) 0 1px, transparent 1px 4px), linear-gradient(180deg, #AEB6C2 0%, #D5DAE2 14%, #EEF1F5 70%, #DDE2E9 100%)",
            boxShadow: "0 -14px 30px -14px rgba(27,42,74,0.45)",
          }}
        />
        <div
          className="h-4"
          style={{ background: "linear-gradient(180deg, #F7F9FB 0%, #B9C0CB 40%, #8E97A5 60%, #6F7887 100%)" }}
        />
      </div>
      <p className="absolute bottom-9 right-4 z-20 max-w-[7.25rem] text-right text-xs text-[#3C4A61] sm:left-6 sm:right-auto sm:max-w-none lg:left-auto lg:right-8">
        Example orders. Items and amounts are illustrative.
      </p>
    </FieldScene>
  );
}
