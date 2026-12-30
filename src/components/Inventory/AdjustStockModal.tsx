"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { adjustInventoryStock } from "@/lib/api";
import { useGetItemHistoryQuery, type InventoryItemApi } from "@/redux/slices/inventoryApiSlice";
import NumberInput from "@/components/ui/NumberInput";

type FlowType = "RECEIVED" | "USED" | "WASTE" | "CORRECT";

const FLOWS: Record<FlowType, { label: string; hint: string; question: string }> = {
  RECEIVED: { label: "New stock arrived", hint: "Something you bought or were given", question: "How much arrived?" },
  USED: { label: "Stock was used", hint: "Cooking, prep or staff meals", question: "How much was used?" },
  WASTE: { label: "Stock was wasted", hint: "Expired, spilled or damaged", question: "How much was wasted?" },
  CORRECT: { label: "The number is wrong", hint: "Type what is really on the shelf", question: "How much is on the shelf?" },
};

const REASONS: Record<string, string> = { PURCHASE: "Arrived", SALE: "Used", WASTE: "Wasted", ADJUSTMENT: "Corrected" };

function StockHistory({ outletId, item }: { outletId: string; item: InventoryItemApi }) {
  const { data: changes, isLoading, isError } = useGetItemHistoryQuery({ outletId, itemId: item.id });
  if (isLoading) return <p className="px-2 py-3 text-sm text-slate-500 sm:px-4">Loading…</p>;
  if (isError || !changes) return <p className="px-2 py-3 text-sm text-slate-500 sm:px-4">Couldn&apos;t load past changes.</p>;
  if (changes.length === 0) return <p className="px-2 py-3 text-sm text-slate-500 sm:px-4">No changes yet.</p>;
  return (
    <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto px-2 sm:px-4">
      {changes.map((c) => (
        <li key={c.id} className="flex items-start justify-between gap-3 py-2 text-sm">
          <span>
            <span className="block font-medium text-slate-900">{REASONS[c.reason] || "Changed"}{c.changedByName && ` by ${c.changedByName}`}</span>
            <span className="block text-slate-500">
              {new Date(c.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
            </span>
          </span>
          <span className="font-semibold tabular-nums text-slate-900">{c.change > 0 ? "+" : ""}{+c.change.toFixed(3)} {item.unit}</span>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  outletId: string;
  item: InventoryItemApi;
  onAdjusted: () => void;
  onClose: () => void;
}

export default function AdjustStockModal({ outletId, item, onAdjusted, onClose }: Props) {
  const [selectedFlow, setSelectedFlow] = useState<FlowType | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  // Flow specific state
  const [amount, setAmount] = useState<number | "">("");
  const [physicalStock, setPhysicalStock] = useState<number | "">("");
  
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const numAmount = Number(amount) || 0;
  const numPhysical = Number(physicalStock) || 0;
  const currentStock = item.currentStock || 0;

  // Keybindings
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let change = 0;
    let backendReason: "PURCHASE" | "SALE" | "WASTE" | "ADJUSTMENT" = "ADJUSTMENT";

    if (selectedFlow === "RECEIVED") {
      if (!Number.isFinite(numAmount) || numAmount <= 0) {
        setError("Please enter the quantity of new stock that arrived.");
        return;
      }
      change = numAmount;
      backendReason = "PURCHASE";
    } else if (selectedFlow === "USED") {
      if (!Number.isFinite(numAmount) || numAmount <= 0) {
        setError("Please enter the quantity of stock used.");
        return;
      }
      if (numAmount > currentStock) {
        setError(`Only ${currentStock} ${item.unit} in stock. Cannot deduct ${numAmount} ${item.unit}.`);
        return;
      }
      change = -numAmount;
      backendReason = "SALE";
    } else if (selectedFlow === "WASTE") {
      if (!Number.isFinite(numAmount) || numAmount <= 0) {
        setError("Please enter the quantity wasted or damaged.");
        return;
      }
      if (numAmount > currentStock) {
        setError(`Only ${currentStock} ${item.unit} in stock. Cannot remove ${numAmount} ${item.unit}.`);
        return;
      }
      change = -numAmount;
      backendReason = "WASTE";
    } else if (selectedFlow === "CORRECT") {
      if (!Number.isFinite(numPhysical) || numPhysical < 0) {
        setError("Please enter the physical stock quantity currently present.");
        return;
      }
      change = numPhysical - currentStock;
      backendReason = "ADJUSTMENT";
    } else {
      return;
    }

    setBusy(true);
    try {
      const idempotencyKey = `${item.id}-${Date.now()}`;
      const res = await adjustInventoryStock(outletId, item.id, change, backendReason, idempotencyKey);
      if (!res.ok) {
        setError(res.error ?? "Failed to update stock.");
        return;
      }
      onAdjusted();
    } finally {
      setBusy(false);
    }
  };

  // Calculations for preview
  let afterUpdate = currentStock;
  if (selectedFlow === "RECEIVED") afterUpdate = currentStock + numAmount;
  if (selectedFlow === "USED" || selectedFlow === "WASTE") afterUpdate = Math.max(0, currentStock - numAmount);
  if (selectedFlow === "CORRECT") afterUpdate = numPhysical;

  const isCorrecting = selectedFlow === "CORRECT";
  const typed = isCorrecting ? physicalStock : amount;
  const round = (n: number) => +n.toFixed(3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-stock-title"
      className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
        <div>
          <h2 id="update-stock-title" className="text-lg font-semibold tracking-tight text-slate-900">{item.name}</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {round(currentStock)} {item.unit} in stock
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      {!selectedFlow ? (
        <div className="p-2">
          <p className="px-2 pb-1 pt-2 text-sm font-medium text-slate-700 sm:px-4">What happened?</p>
          {(Object.keys(FLOWS) as FlowType[]).map((key) => (
            <button aria-label="Next"
              key={key}
              type="button"
              onClick={() => setSelectedFlow(key)}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3 text-left hover:bg-slate-50 sm:px-4"
            >
              <span>
                <span className="block text-sm font-semibold text-slate-900">{FLOWS[key].label}</span>
                <span className="block text-sm text-slate-500">{FLOWS[key].hint}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          ))}
          <div className="mt-1 border-t border-slate-100 pt-1">
            <button
              type="button"
              aria-expanded={showHistory}
              onClick={() => setShowHistory(!showHistory)}
              className="flex h-10 w-full items-center justify-between rounded-xl px-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50 sm:px-4"
            >
              Past changes
              <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${showHistory ? "rotate-90" : ""}`} />
            </button>
            {showHistory && <StockHistory outletId={outletId} item={item} />}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-4 py-4 sm:px-6">
            <button
              type="button"
              onClick={() => {
                setSelectedFlow(null);
                setAmount("");
                setPhysicalStock("");
                setError(null);
              }}
              className="-ml-1.5 inline-flex h-8 items-center gap-1 rounded-lg px-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <ChevronLeft className="h-4 w-4" /> {FLOWS[selectedFlow].label}
            </button>
            <div>
              <label htmlFor="stock-amount" className="mb-1.5 block text-sm font-medium text-slate-700">
                {FLOWS[selectedFlow].question} ({item.unit})
              </label>
              <NumberInput
                key={selectedFlow}
                id="stock-amount"
                allowEmpty
                min={0}
                required
                autoFocus
                value={typed}
                onChange={(v) => {
                  (isCorrecting ? setPhysicalStock : setAmount)(v);
                  setError(null);
                }}
                className="h-12 w-full rounded-xl border border-slate-300 px-3.5 text-lg font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              {typed !== "" && (
                <p className="mt-2 text-sm text-slate-600">
                  Stock goes from {round(currentStock)} to <span className="font-semibold text-slate-900">{round(afterUpdate)} {item.unit}</span>
                </p>
              )}
            </div>
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800">{error}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
            <button type="button" onClick={onClose} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={busy || typed === ""} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23] disabled:opacity-50">
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
