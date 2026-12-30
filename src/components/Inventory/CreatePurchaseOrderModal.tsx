"use client";

import React, { useState, useMemo } from "react";
import { X, Loader2 } from "lucide-react";
import { InventoryItemApi } from "@/redux/slices/inventoryApiSlice";
import NumberInput from "@/components/ui/NumberInput";
import {
  useGetSuppliersQuery,
  useCreatePurchaseOrderMutation,
} from "@/redux/slices/procurementApiSlice";
import { useRequestKeys } from "@/lib/useRequestKeys";
import { apiErrorMessage } from "@/lib/apiError";
import { formatRupees } from "@/lib/pricing";
import SkeletonCard from "@/components/ui/SkeletonCard";

interface CustomPOLine {
  itemId: string;
  itemName: string;
  unit: string;
  currentStock: number;
  quantity: number;
  unitCostRupees: number;
}

interface Props {
  outletId: string;
  allItems: InventoryItemApi[];
  prefilledSupplierId?: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreatePurchaseOrderModal({
  outletId,
  allItems = [],
  prefilledSupplierId,
  onClose,
  onSuccess,
}: Props) {
  const { data: suppliers = [], isLoading: isLoadingSuppliers } = useGetSuppliersQuery(undefined, {
    skip: !outletId,
  });
  const [createPO, { isLoading: isSubmitting }] = useCreatePurchaseOrderMutation();
  const keyFor = useRequestKeys();

  const [pickedSupplierId, setSelectedSupplierId] = useState(prefilledSupplierId || "");
  const selectedSupplierId = pickedSupplierId || suppliers[0]?.id || "";

  const [lines, setLines] = useState<CustomPOLine[]>([]);
  const [selectedItemIdToAdd, setSelectedItemIdToAdd] = useState<string>("");
  const [addQty, setAddQty] = useState<number>(10);

  const [error, setError] = useState<string | null>(null);

  const selectedSup = suppliers.find((s) => s.id === selectedSupplierId);

  const unaddedItems = useMemo(() => {
    const existingIds = new Set(lines.map((l) => l.itemId));
    // Under "All outlets" the order goes to the supplier's own outlet, so offer only what that outlet stocks
    return allItems.filter((i) => !existingIds.has(i.id) && (outletId !== "all" || !selectedSup?.outletId || i.outletId === selectedSup.outletId));
  }, [allItems, lines, outletId, selectedSup]);

  const handleSupplierChange = (id: string) => {
    const next = suppliers.find((s) => s.id === id);
    if (outletId === "all" && next?.outletId !== selectedSup?.outletId) setLines([]);
    setSelectedSupplierId(id);
    setSelectedItemIdToAdd("");
  };

  const handleAddItemLine = () => {
    if (!selectedItemIdToAdd) return;
    const foundItem = allItems.find((i) => i.id === selectedItemIdToAdd);
    if (!foundItem) return;

    const rupees = (foundItem.unitCostPaise || 0) / 100;

    setLines((prev) => [
      ...prev,
      {
        itemId: foundItem.id,
        itemName: foundItem.name,
        unit: foundItem.unit,
        currentStock: foundItem.currentStock || 0,
        quantity: Math.max(1, addQty),
        unitCostRupees: rupees,
      },
    ]);

    setSelectedItemIdToAdd("");
    setAddQty(10);
  };

  const handleQtyChange = (itemId: string, qty: number) => {
    setLines((prev) =>
      prev.map((l) => (l.itemId === itemId ? { ...l, quantity: Math.max(1, qty) } : l))
    );
  };

  const handleCostChange = (itemId: string, rupees: number) => {
    setLines((prev) =>
      prev.map((l) => (l.itemId === itemId ? { ...l, unitCostRupees: Math.max(0, rupees) } : l))
    );
  };

  const handleRemoveLine = (itemId: string) => {
    setLines((prev) => prev.filter((l) => l.itemId !== itemId));
  };

  const totalPaise = useMemo(() => {
    return lines.reduce((sum, line) => sum + Math.round(line.quantity * line.unitCostRupees * 100), 0);
  }, [lines]);

  const handleSubmitPO = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedSupplierId) {
      setError("Choose a supplier.");
      return;
    }

    if (lines.length === 0) {
      setError("Add at least one item.");
      return;
    }

    try {
      const payloadItems = lines.map((l) => ({
        itemId: l.itemId,
        orderedQuantity: l.quantity,
        unitCostPaise: Math.round(l.unitCostRupees * 100),
      }));

      const payload = { supplierId: selectedSupplierId, items: payloadItems };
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
      aria-labelledby="add-po-modal-title"
      className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
        <h2 id="add-po-modal-title" className="text-lg font-semibold tracking-tight text-slate-900">New order</h2>
        <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmitPO} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="space-y-4 border-b border-slate-100 px-4 py-4 sm:px-6">
            {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800">{error}</p>}

            {isLoadingSuppliers ? (
              <SkeletonCard className="h-20" />
            ) : suppliers.length === 0 ? (
              <p className="text-sm text-slate-600">Add a supplier first, on the Suppliers tab.</p>
            ) : (
              <div>
                <label htmlFor="po-supplier" className="mb-1.5 block text-sm font-medium text-slate-700">Supplier</label>
                <select
                  id="po-supplier"
                  required
                  value={selectedSupplierId}
                  onChange={(e) => handleSupplierChange(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {outletId === "all" && s.outlet ? ` (${s.outlet.name})` : ""}
                    </option>
                  ))}
                </select>
                {selectedSup && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    {selectedSup.type === "ONLINE"
                      ? "They see this order in their Alayn login."
                      : `Alayn keeps a record. Ring ${selectedSup.contactPerson || "them"} on ${selectedSup.phone} to place it.`}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="po-item" className="mb-1.5 block text-sm font-medium text-slate-700">Add an item</label>
              <div className="flex flex-wrap gap-2">
                <select
                  id="po-item"
                  value={selectedItemIdToAdd}
                  onChange={(e) => setSelectedItemIdToAdd(e.target.value)}
                  className="h-11 min-w-0 flex-1 basis-52 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Choose an item</option>
                  {unaddedItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.currentStock || 0} {item.unit} left)
                    </option>
                  ))}
                </select>
                <NumberInput
                  min={1}
                  aria-label="Quantity to add"
                  value={addQty}
                  onChange={setAddQty}
                  className="h-11 w-20 rounded-xl border border-slate-300 bg-white px-2.5 text-center text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddItemLine}
                  disabled={!selectedItemIdToAdd}
                  className="h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-40 transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {lines.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-slate-500">No items in this order yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lines.map((line) => (
                <li key={line.itemId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
                  <div className="min-w-0 flex-1 basis-full sm:basis-32">
                    <p className="truncate text-sm font-semibold text-slate-900">{line.itemName}</p>
                    <p className="text-xs text-slate-500">{line.currentStock} {line.unit} left</p>
                  </div>
                  <div className="flex h-10 items-center rounded-lg border border-slate-300 bg-white pr-2.5 focus-within:border-slate-900">
                    <NumberInput
                      min={1}
                      aria-label={`${line.itemName} quantity`}
                      value={line.quantity}
                      onChange={(qty) => handleQtyChange(line.itemId, qty)}
                      className="w-14 bg-transparent px-2 text-right text-sm font-semibold text-slate-900 focus:outline-none"
                    />
                    <span className="min-w-9 text-sm text-slate-500">{line.unit}</span>
                  </div>
                  <div className="flex h-10 items-center rounded-lg border border-slate-300 bg-white pl-2.5 pr-2.5 focus-within:border-slate-900">
                    <span className="text-sm text-slate-500">₹</span>
                    <NumberInput
                      min={0}
                      aria-label={`${line.itemName} price per ${line.unit}`}
                      value={line.unitCostRupees}
                      onChange={(rupees) => handleCostChange(line.itemId, rupees)}
                      className="w-16 bg-transparent px-1 text-right text-sm text-slate-900 focus:outline-none"
                    />
                    <span className="text-sm text-slate-500">each</span>
                  </div>
                  <span className="ml-auto min-w-20 text-right text-sm font-semibold tabular-nums text-slate-900">
                    {formatRupees(line.quantity * line.unitCostRupees)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveLine(line.itemId)}
                    aria-label={`Remove ${line.itemName}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:px-6">
          <p className="text-sm text-slate-600">
            Total <span className="ml-1 text-lg font-semibold tabular-nums text-slate-900">{formatRupees(totalPaise / 100)}</span>
          </p>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={isSubmitting || lines.length === 0 || !selectedSupplierId} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23] disabled:opacity-50">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create order
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
