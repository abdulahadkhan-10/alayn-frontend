"use client";

import React, { useState } from "react";
import { Loader2, Send, Store } from "lucide-react";
import { TModal } from "@/components/ui/TModal";
import {
  AppMenuStatus,
  DeliveryApp,
  useGetAppStoreOpenQuery,
  useGetAppMenuResultQuery,
  usePushAppMenuMutation,
  useSetAppStoreOpenMutation,
} from "@/redux/slices/menuApiSlice";

const APP_NAME: Record<DeliveryApp, string> = { SWIGGY: "Swiggy", ZOMATO: "Zomato" };

type Action = "SEND_MENU" | "START_ORDERS" | "STOP_ORDERS";

const CONFIRM: Record<Action, { title: (app: string) => string; text: (app: string) => string; button: string }> = {
  SEND_MENU: {
    title: (app) => `Send this menu to ${app}?`,
    text: (app) => `It replaces the menu customers see on ${app} now. Items that are only on ${app} and not in Alayn will be removed there.`,
    button: "Send menu",
  },
  START_ORDERS: {
    title: (app) => `Start taking ${app} orders?`,
    text: (app) => `Customers will be able to order from this outlet on ${app}.`,
    button: "Start orders",
  },
  STOP_ORDERS: {
    title: (app) => `Stop taking ${app} orders?`,
    text: (app) => `This outlet will show as closed on ${app} until you start orders again.`,
    button: "Stop orders",
  },
};

const errorMessage = (err: unknown) =>
  (err as { data?: { error?: { message?: string } } })?.data?.error?.message || "Something went wrong. Please try again.";

function AppCard({ outletId, app, lastPush }: { outletId: string } & AppMenuStatus["apps"][number]) {
  const name = APP_NAME[app];
  const [pending, setPending] = useState<Action | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [pushMenu, { isLoading: isSending }] = usePushAppMenuMutation();
  const [setStoreOpen, { isLoading: isSwitching }] = useSetAppStoreOpenMutation();
  const [justSent, setJustSent] = useState(false);
  const [isAnswered, setIsAnswered] = useState(false);
  const result = useGetAppMenuResultQuery(
    { outletId, app, sentAt: lastPush?.at },
    // The app needs a few seconds to read a new menu, so keep asking until it answers
    { skip: !lastPush, refetchOnMountOrArgChange: true, pollingInterval: justSent && !isAnswered ? 10_000 : 0 },
  );
  const answer = result.currentData;
  const answered = !!answer && answer.state !== "UNKNOWN";
  if (answered !== isAnswered) setIsAnswered(answered);
  const store = useGetAppStoreOpenQuery({ outletId, app }, { refetchOnMountOrArgChange: true });
  // Unknown while checking, or when the app can't be asked: then both buttons are offered
  const isOpen = store.isFetching || store.isError ? null : store.data?.open ?? null;
  const isBusy = isSending || isSwitching;

  const run = async (action: Action) => {
    setMessage(null);
    setProblems([]);
    try {
      if (action === "SEND_MENU") {
        const { sent, problems: found } = await pushMenu({ outletId, app }).unwrap();
        setProblems(found);
        if (sent) setJustSent(true);
      } else {
        const open = action === "START_ORDERS";
        await setStoreOpen({ outletId, app, open }).unwrap();
        setMessage({ ok: true, text: open ? `${name} orders are on.` : `${name} orders are off.` });
        store.refetch();
      }
    } catch (err) {
      setMessage({ ok: false, text: errorMessage(err) });
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
      <div>
        <h3 className="text-base font-bold text-[#1B2A4A]">{name}</h3>
        <p className="text-xs text-slate-600 mt-0.5">
          {lastPush
            ? `Menu last sent ${new Date(lastPush.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
            : "Menu not sent yet"}
        </p>
        <p className={`text-sm font-bold mt-2 ${isOpen === null ? "text-slate-600" : isOpen ? "text-emerald-700" : "text-rose-700"}`}>
          {store.isFetching
            ? `Checking if ${name} is open…`
            : isOpen === null
              ? `Could not check if ${name} is open`
              : isOpen
                ? `Open: taking ${name} orders`
                : `Closed: not taking ${name} orders`}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setPending("SEND_MENU")}
          className="bg-[#D3232A] hover:bg-[#b01e23] disabled:opacity-60 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" /> Send menu to {name}
        </button>
        {(["START_ORDERS", "STOP_ORDERS"] as const)
          .filter((action) => isOpen === null || isOpen === (action === "STOP_ORDERS"))
          .map((action) => (
          <button
            key={action}
            type="button"
            disabled={isBusy}
            onClick={() => setPending(action)}
            className="border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer"
          >
            <Store className="w-4 h-4" /> {CONFIRM[action].button}
          </button>
        ))}
      </div>

      <div role="status" className="space-y-3 empty:hidden">
        {message && (
          <p className={`text-xs font-semibold ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>{message.text}</p>
        )}
        {problems.length > 0 && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs text-rose-900">
            <p className="font-bold">Nothing was sent. Please fix these first:</p>
            <ul className="list-disc pl-4 mt-1.5 space-y-1">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {lastPush && (
        <div role="status" className="text-sm">
          {answer?.state === "ACCEPTED" ? (
            <p className="font-bold text-emerald-700">{name} accepted your menu. It can take a while to show in the app.</p>
          ) : answer?.state === "REFUSED" ? (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-rose-900">
              <p className="font-bold">{name} refused this menu, so customers still see the old one. Its reasons:</p>
              <ul className="list-disc pl-4 mt-1.5 space-y-1">
                {answer.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-slate-600">
              {justSent || result.isFetching ? `Menu sent. Waiting for ${name} to answer…` : `${name} has not said if it accepted this menu.`}{" "}
              <button
                type="button"
                disabled={result.isFetching}
                onClick={() => result.refetch()}
                className="font-bold text-[#1B2A4A] underline underline-offset-2 disabled:opacity-60 cursor-pointer"
              >
                Check again
              </button>
            </p>
          )}
        </div>
      )}

      <TModal open={!!pending} className="p-4 bg-slate-900/60 backdrop-blur-sm">
        {pending && (
          <div role="alertdialog" aria-modal="true" aria-label={CONFIRM[pending].title(name)} className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-black text-[#1B2A4A]">{CONFIRM[pending].title(name)}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{CONFIRM[pending].text(name)}</p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                autoFocus
                disabled={isBusy}
                onClick={() => setPending(null)}
                className="flex-1 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => run(pending)}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-[#D3232A] hover:bg-[#b01e23] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isBusy && <Loader2 className="w-4 h-4 animate-spin" />} {CONFIRM[pending].button}
              </button>
            </div>
          </div>
        )}
      </TModal>
    </section>
  );
}

export default function AppMenuPanel({ outletId, status }: { outletId: string; status: AppMenuStatus }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Switching an item on or off updates the apps by itself. After any other change (prices, names, photos, add-ons, new or deleted items),
        send the menu again.
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {status.apps.map((entry) => (
          <AppCard key={`${outletId}-${entry.app}`} outletId={outletId} {...entry} />
        ))}
      </div>
    </div>
  );
}
