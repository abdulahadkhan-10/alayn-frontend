"use client";

import React, { useMemo, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { InventoryItemApi, useCreateItemMutation } from "@/redux/slices/inventoryApiSlice";
import { SupplierItemApi } from "@/redux/slices/supplierApiSlice";
import { useCreatePurchaseOrderMutation } from "@/redux/slices/procurementApiSlice";
import type { MarketplaceSupplier } from "./SupplierMarketplaceSection";
import { apiErrorMessage } from "@/lib/apiError";
import { useRequestKeys } from "@/lib/useRequestKeys";
import { formatRupees } from "@/lib/pricing";
import QuantityInput from "./QuantityInput";
import { sameProduct } from "./catalogMatch";

interface Line {
  catalogItem: SupplierItemApi;
  quantity: number;
  /** The restaurant's own inventory item that receives this stock */
  inventoryItemId: string;
}

interface Props {
  outletId: string;
  supplier: MarketplaceSupplier;
  catalogItems: SupplierItemApi[];
  initialQuantities?: Record<string, number>;
  inventoryItems: InventoryItemApi[];
  /** The stock item being ordered, when it is already known (from Compare prices) */
  linkedItemId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A SKU for an inventory item created from a catalog item, e.g. "BUF-4821" (unique per outlet). */
const skuFor = (name: string) =>
  `${name.replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "ITM"}-${Math.floor(1000 + Math.random() * 9000)}`;

/**
 * Orders from a marketplace supplier. Prices and minimums come from the supplier's catalog; for each
 * line the restaurant picks which of its own inventory items the delivery goes into, or creates one.
 */
export default function MarketplacePOModal({
  outletId,
  supplier,
  catalogItems,
  initialQuantities,
  inventoryItems,
  linkedItemId,
  onClose,
  onSuccess,
}: Props) {
  const [createPO, { isLoading: isSubmitting }] = useCreatePurchaseOrderMutation();
  const keyFor = useRequestKeys();
  const [createItem] = useCreateItemMutation();
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // An inventory item with exactly the same name is pre-selected; the restaurant can change it.
  const [lines, setLines] = useState<Line[]>(() =>
    catalogItems.map((catalogItem) => ({
      catalogItem,
      quantity: initialQuantities?.[catalogItem.id] || Number(catalogItem.minOrderQty) || 1,
      inventoryItemId: linkedItemId || inventoryItems.find((inv) => sameName(inv.name, catalogItem.name))?.id || "",
    }))
  );

  const isAllOutlets = !outletId || outletId === "all";

  const updateLine = (catalogItemId: string, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l) => (l.catalogItem.id === catalogItemId ? { ...l, ...patch } : l)));

  const removeLine = (catalogItemId: string) =>
    setLines((prev) => prev.filter((l) => l.catalogItem.id !== catalogItemId));

  const totalPaise = useMemo(
    () => lines.reduce((sum, l) => sum + Math.round(l.quantity * l.catalogItem.pricePaise), 0),
    [lines]
  );

  const handleCreateInventoryItem = async (line: Line) => {
    const { catalogItem } = line;
    setError(null);
    setCreatingFor(catalogItem.id);
    try {
      const res = await createItem({
        name: catalogItem.name,
        sku: skuFor(catalogItem.name),
        category: catalogItem.category,
        unit: catalogItem.unit,
        reorderThreshold: 0,
        unitCostPaise: catalogItem.pricePaise,
        outletId,
      }).unwrap();
      updateLine(catalogItem.id, { inventoryItemId: res.id });
    } catch (err) {
      setError(apiErrorMessage(err, `Couldn't add ${catalogItem.name} to your stock.`));
    } finally {
      setCreatingFor(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (lines.length === 0) {
      setError("Add at least one item.");
      return;
    }
    for (const l of lines) {
      if (!l.inventoryItemId) {
        setError(`Choose which of your stock items "${l.catalogItem.name}" adds to, or create it.`);
        return;
      }
      const min = Number(l.catalogItem.minOrderQty) || 0;
      if (l.quantity < min) {
        setError(`${supplier.name} needs at least ${min} ${l.catalogItem.unit} of ${l.catalogItem.name}.`);
        return;
      }
    }
    const linked = lines.map((l) => l.inventoryItemId);
    if (new Set(linked).size !== linked.length) {
      setError("Two lines add to the same stock item. Choose a different one for each.");
      return;
    }

    try {
      const payload = {
        supplierId: supplier.id,
        items: lines.map((l) => ({
          itemId: l.inventoryItemId,
          orderedQuantity: l.quantity,
          unitCostPaise: l.catalogItem.pricePaise,
        })),
      };
      await createPO({ ...payload, clientRequestId: keyFor(payload) }).unwrap();
      onSuccess();
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't create the order. Please try again."));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="marketplace-po-title"
      className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
        <h2 id="marketplace-po-title" className="text-lg font-semibold tracking-tight text-slate-900">Order from {supplier.name}</h2>
        <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          {isAllOutlets && (
            <p className="mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950 sm:mx-6">
              Choose one outlet at the top of the page first. An order is delivered to one outlet.
            </p>
          )}
          {error && (
            <p role="alert" className="mx-4 mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800 sm:mx-6">{error}</p>
          )}

          {lines.length === 0 ? (
            <p className="px-4 py-14 text-center text-sm text-slate-500">No items left in this order.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lines.map((line) => {
                const { catalogItem } = line;
                const linkedItem = inventoryItems.find((i) => i.id === line.inventoryItemId);
                const unitMismatch = linkedItem && linkedItem.unit.trim().toLowerCase() !== catalogItem.unit.trim().toLowerCase();
                const min = Number(catalogItem.minOrderQty) || 0;
                // Likely matches first. Not picked for them: "Peanut Butter" must not land in "Butter"
                const likely = (i: InventoryItemApi) => sameProduct(i.name, catalogItem.name);
                const options = [...inventoryItems.filter(likely), ...inventoryItems.filter((i) => !likely(i))];
                return (
                  <li key={catalogItem.id} className="px-4 py-4 sm:px-6">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <div className="min-w-0 flex-1 basis-full sm:basis-40">
                        <p className="text-sm font-semibold text-slate-900">{catalogItem.name}</p>
                        <p className="text-xs tabular-nums text-slate-500">
                          {formatRupees(catalogItem.pricePaise / 100)} / {catalogItem.unit} · at least {min || 1} {catalogItem.unit}
                        </p>
                      </div>
                      <div className="flex h-10 items-center rounded-lg border border-slate-300 bg-white pr-2.5 focus-within:border-slate-900">
                        <QuantityInput
                          value={line.quantity}
                          min={min || 1}
                          onChange={(quantity) => updateLine(catalogItem.id, { quantity })}
                          aria-label={`${catalogItem.name} quantity in ${catalogItem.unit}`}
                          className="w-14 bg-transparent px-2 text-right text-sm font-semibold text-slate-900 focus:outline-none"
                        />
                        <span className="min-w-9 text-sm text-slate-500">{catalogItem.unit}</span>
                      </div>
                      <span className="ml-auto min-w-20 text-right text-sm font-semibold tabular-nums text-slate-900">
                        {formatRupees((line.quantity * catalogItem.pricePaise) / 100)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLine(catalogItem.id)}
                        aria-label={`Remove ${catalogItem.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <label htmlFor={`link-${catalogItem.id}`} className="text-sm text-slate-600">Adds to your stock of</label>
                      <select
                        id={`link-${catalogItem.id}`}
                        value={line.inventoryItemId}
                        onChange={(e) => updateLine(catalogItem.id, { inventoryItemId: e.target.value })}
                        className={`h-10 min-w-0 flex-1 basis-48 rounded-lg border bg-white px-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none ${
                          line.inventoryItemId ? "border-slate-300" : "border-amber-400"
                        }`}
                      >
                        <option value="">Choose a stock item</option>
                        {options.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.name} ({inv.currentStock || 0} {inv.unit} left)
                          </option>
                        ))}
                      </select>
                    </div>
                    {!line.inventoryItemId && (
                      <button
                        type="button"
                        onClick={() => handleCreateInventoryItem(line)}
                        disabled={creatingFor !== null || isAllOutlets}
                        className="mt-1.5 inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-[#D3232A] hover:underline disabled:opacity-50"
                      >
                        {creatingFor === catalogItem.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Not in your stock? Add {catalogItem.name}
                      </button>
                    )}
                    {unitMismatch && (
                      <p className="mt-1.5 text-sm text-amber-800">
                        You count this in {linkedItem.unit}, but the supplier sells it in {catalogItem.unit}.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-6">
          <p className="text-sm text-slate-600">
            Total <span className="ml-1 text-lg font-semibold tabular-nums text-slate-900">{formatRupees(totalPaise / 100)}</span>
          </p>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={isSubmitting || lines.length === 0 || isAllOutlets} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23] disabled:opacity-50">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Send order
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
