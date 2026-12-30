"use client";

import React, { useState, useRef, useEffect } from "react";
import { X, AlertTriangle, Loader2 } from "lucide-react";
import { useBranch } from "@/lib/BranchContext";
import { useCreateItemMutation } from "@/redux/slices/inventoryApiSlice";
import { apiErrorMessage } from "@/lib/apiError";
import NumberInput from "@/components/ui/NumberInput";

const STANDARD_UNITS = [
  { value: "kg",    label: "Kilograms (kg)" },
  { value: "g",     label: "Grams (g)" },
  { value: "L",     label: "Liters (L)" },
  { value: "mL",    label: "Milliliters (mL)" },
  { value: "units", label: "Units / Pieces" },
  { value: "packs", label: "Packs / Boxes" },
  { value: "cans",  label: "Cans" },
  { value: "bottles", label: "Bottles" },
];

const COMMON_CATEGORIES = [
  "Dairy",
  "Produce",
  "Meat & Poultry",
  "Beverages",
  "Bakery",
  "Syrups & Sauces",
  "Packaging",
  "Frozen Goods",
  "General",
];

interface Props {
  outletId: string;
  onCreated: () => void;
  onClose: () => void;
}

export default function AddItemModal({
  outletId,
  onCreated,
  onClose,
}: Props) {
  const { branches } = useBranch();
  const [createItem] = useCreateItemMutation();

  // Under "All outlets" nothing is picked, so the item can't land in the wrong outlet
  const [selectedOutletId, setSelectedOutletId] = useState(outletId === "all" ? "" : outletId);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("General");
  const [unit, setUnit] = useState("units");
  const [currentQty, setCurrentQty] = useState<number | "">(0);
  const [notifyBelow, setNotifyBelow] = useState<number | "">(5);
  const [costText, setCostText] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstInputRef.current?.focus();
  }, []);

  const realOutlets = (branches || []).filter((b) => b.id !== "all");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Item name is required.");
      return;
    }

    const initialStockNum = Number(currentQty) || 0;
    const reorderNum = Number(notifyBelow) || 0;
    const costRupeesNum = Number(costText) || 0;
    const unitCostPaise = Math.round(costRupeesNum * 100);

    setBusy(true);

    try {
      await createItem({
        name: trimmedName,
        sku: `${trimmedName.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        category,
        unit,
        reorderThreshold: reorderNum,
        unitCostPaise,
        currentStock: initialStockNum,
        outletId: selectedOutletId,
      }).unwrap();

      onCreated();
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't add the item. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-item-title"
      className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-5 border-b border-slate-100 bg-white">
        <div>
          <h2 id="add-item-title" className="text-lg font-semibold text-slate-900 tracking-tight">
            Add item
          </h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* ── Form Body ── */}
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="p-4 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-800">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* 2-Column Symmetrical Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

            {/* Name */}
            <div>
              <label htmlFor="item-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Name
              </label>
              <input
                ref={firstInputRef}
                id="item-name"
                required
                type="text"
                placeholder="e.g. Fresh Milk, Espresso Beans"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-800 focus:outline-none"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {/* Branch / Outlet */}
            {realOutlets.length > 1 ? (
              <div>
                <label htmlFor="item-outlet" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Outlet
                </label>
                <select
                  id="item-outlet"
                  required
                  value={selectedOutletId}
                  onChange={(e) => setSelectedOutletId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white focus:border-slate-800 focus:outline-none"
                >
                  <option value="" disabled>Choose an outlet</option>
                  {realOutlets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="item-category" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="item-category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white focus:border-slate-800 focus:outline-none"
                >
                  {COMMON_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Category (if branch was rendered in column 2) */}
            {realOutlets.length > 1 && (
              <div>
                <label htmlFor="item-category" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="item-category"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white focus:border-slate-800 focus:outline-none"
                >
                  {COMMON_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Unit Measurement */}
            <div>
              <label htmlFor="item-unit" className="block text-sm font-medium text-slate-700 mb-1.5">
                Counted in
              </label>
              <select
                id="item-unit"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white focus:border-slate-800 focus:outline-none"
              >
                {STANDARD_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Current Quantity */}
            <div>
              <label htmlFor="item-qty" className="block text-sm font-medium text-slate-700 mb-1.5">
                How much you have now
              </label>
              <NumberInput
                id="item-qty"
                allowEmpty
                min={0}
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-800 focus:outline-none"
                value={currentQty}
                onChange={setCurrentQty}
              />
            </div>

            {/* Low Stock Threshold */}
            <div>
              <label htmlFor="item-notify" className="block text-sm font-medium text-slate-700 mb-1.5">
                Warn me when it drops to
              </label>
              <NumberInput
                id="item-notify"
                allowEmpty
                min={0}
                placeholder="5"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-800 focus:outline-none"
                value={notifyBelow}
                onChange={setNotifyBelow}
              />
            </div>

            {/* Unit Cost */}
            <div>
              <label htmlFor="item-cost" className="block text-sm font-medium text-slate-700 mb-1.5">
                Cost for one (₹)
              </label>
              <input
                id="item-cost"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-800 focus:outline-none"
                value={costText}
                onChange={(e) => setCostText(e.target.value)}
              />
            </div>

          </div>
        </div>

        {/* ── Footer ── */}
        <div className="px-4 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D3232A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#b01e23] transition-colors disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Adding…
              </>
            ) : (
              "Add item"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
