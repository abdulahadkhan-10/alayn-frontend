"use client";

import React, { useState, useMemo } from "react";
import { X, Loader2 } from "lucide-react";
import { InventoryItemApi } from "@/redux/slices/inventoryApiSlice";
import NumberInput from "@/components/ui/NumberInput";
import {
  useGetSuppliersQuery,
  useCreatePurchaseOrderMutation,
  SupplierApi,
} from "@/redux/slices/procurementApiSlice";
import { useRequestKeys } from "@/lib/useRequestKeys";
import { apiErrorMessage } from "@/lib/apiError";
import { formatRupees } from "@/lib/pricing";

interface SmartPOItemLine {
  item: InventoryItemApi;
  suggestedQty: number;
  unitCostPaise: number;
  /** Empty until the user picks one; supplierOf() fills in the default */
  selectedSupplierId: string;
}

interface Props {
  outletId: string;
  lowStockItems: InventoryItemApi[];
  onClose: () => void;
  onSuccess: () => void;
}

export default function SmartPOModal({
  outletId,
  lowStockItems,
  onClose,
  onSuccess,
}: Props) {
  const { data: suppliers = [] } = useGetSuppliersQuery(undefined, { skip: !outletId });
  const [createPO, { isLoading: isSubmitting }] = useCreatePurchaseOrderMutation();
  // One key per supplier's PO: if the loop fails part-way and the user retries, the POs that
  // already went through are returned again instead of being created a second time
  const keyFor = useRequestKeys();

  const [lines, setLines] = useState<SmartPOItemLine[]>(() => {
    return lowStockItems.map((item) => {
      const current = item.currentStock || 0;
      const reorder = item.reorderThreshold || 1;
      const suggested = Math.max(Math.ceil(reorder * 2 - current), 5);

      return {
        item,
        suggestedQty: suggested,
        unitCostPaise: item.unitCostPaise,
        selectedSupplierId: "",
      };
    });
  });

  const [error, setError] = useState<string | null>(null);

  // Suppliers of the item's own outlet (a delivery goes to one outlet), its category first
  const suppliersFor = (item: InventoryItemApi): SupplierApi[] => {
    const local = suppliers.filter((s) => !s.outletId || !item.outletId || s.outletId === item.outletId);
    const cat = item.category?.toLowerCase().trim();
    const sells = (s: SupplierApi) => {
      const c = s.category?.toLowerCase().trim();
      return !!c && !!cat && (c.includes(cat) || cat.includes(c));
    };
    return [...local.filter(sells), ...local.filter((s) => !sells(s))];
  };

  const supplierOf = (line: SmartPOItemLine) => line.selectedSupplierId || suppliersFor(line.item)[0]?.id || "";

  const handleLineQtyChange = (itemId: string, qty: number) => {
    setLines((prev) =>
      prev.map((l) => (l.item.id === itemId ? { ...l, suggestedQty: Math.max(1, qty) } : l))
    );
  };

  const handleLineSupplierChange = (itemId: string, supId: string) => {
    setLines((prev) =>
      prev.map((l) => (l.item.id === itemId ? { ...l, selectedSupplierId: supId } : l))
    );
  };

  const handleRemoveLine = (itemId: string) => {
    setLines((prev) => prev.filter((l) => l.item.id !== itemId));
  };

  const groupedBySupplier: Record<string, SmartPOItemLine[]> = {};
  lines.forEach((line) => (groupedBySupplier[supplierOf(line)] ??= []).push(line));

  const totalEstimatedPaise = useMemo(() => {
    return lines.reduce((sum, line) => sum + line.suggestedQty * line.unitCostPaise, 0);
  }, [lines]);

  const handleGeneratePOs = async () => {
    setError(null);
    const supplierIds = Object.keys(groupedBySupplier);
    if (supplierIds.length === 0) return;
    const missing = lines.find((l) => !supplierOf(l));
    if (missing) {
      setError(`Choose a supplier for ${missing.item.name}, or remove it.`);
      return;
    }

    try {
      for (const supId of supplierIds) {
        const poLines = groupedBySupplier[supId].map((l) => ({
          itemId: l.item.id,
          orderedQuantity: l.suggestedQty,
          unitCostPaise: l.unitCostPaise,
        }));

        const payload = { supplierId: supId, items: poLines };
        await createPO({ ...payload, clientRequestId: keyFor(payload) }).unwrap();
      }

      onSuccess();
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't place the order. Please try again."));
    }
  };

  const orderCount = Object.keys(groupedBySupplier).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="restock-items-title"
      className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
        <div>
          <h2 id="restock-items-title" className="text-lg font-semibold tracking-tight text-slate-900">Order low items</h2>
          <p className="mt-0.5 text-sm text-slate-500">Check the amounts and who you buy from. Each supplier gets their own order.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {error && <p role="alert" className="m-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800 sm:mx-6">{error}</p>}
        {lines.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-slate-600">Nothing left to order.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {lines.map((line) => {
              const choices = suppliersFor(line.item);
              return (
                <li key={line.item.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:px-6">
                  <div className="min-w-0 flex-1 basis-full sm:basis-40">
                    <p className="truncate text-sm font-semibold text-slate-900">{line.item.name}</p>
                    <p className="text-xs text-slate-500">
                      {line.item.currentStock || 0} {line.item.unit} left
                      {outletId === "all" && line.item.outlet && ` · ${line.item.outlet.name}`}
                    </p>
                  </div>
                  <select
                    aria-label={`Supplier for ${line.item.name}`}
                    value={supplierOf(line)}
                    onChange={(e) => handleLineSupplierChange(line.item.id, e.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none sm:w-48 sm:flex-none"
                  >
                    {choices.length === 0 && <option value="">No supplier added</option>}
                    {choices.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <div className="flex h-10 items-center rounded-lg border border-slate-300 bg-white pr-2.5 focus-within:border-slate-900">
                    <NumberInput
                      min={1}
                      aria-label={`${line.item.name} quantity`}
                      value={line.suggestedQty}
                      onChange={(qty) => handleLineQtyChange(line.item.id, qty)}
                      className="w-14 bg-transparent px-2 text-right text-sm font-semibold text-slate-900 focus:outline-none"
                    />
                    <span className="min-w-9 text-sm text-slate-500">{line.item.unit}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveLine(line.item.id)}
                    aria-label={`Remove ${line.item.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-6">
        <p className="text-sm text-slate-600">
          About <span className="ml-1 text-lg font-semibold tabular-nums text-slate-900">{formatRupees(totalEstimatedPaise / 100)}</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
          <button
            type="button"
            onClick={handleGeneratePOs}
            disabled={isSubmitting || lines.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23] disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {orderCount > 1 ? `Create ${orderCount} orders` : "Create order"}
          </button>
        </div>
      </div>
    </div>
  );
}
