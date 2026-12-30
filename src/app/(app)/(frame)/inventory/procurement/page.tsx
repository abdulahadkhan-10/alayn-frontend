"use client";

import React, { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "@/components/common/PageHeader";
import InventoryNavTabs from "@/components/Inventory/InventoryNavTabs";
import { useBranch } from "@/lib/BranchContext";
import { useAppSelector } from "@/redux/store/hooks";
import {
  useGetSuppliersQuery,
  useDeleteSupplierMutation,
  useGetPurchaseOrdersQuery,
  useReceivePOItemMutation,
  useCancelPurchaseOrderMutation,
  useClosePurchaseOrderMutation,
  SupplierApi,
  PurchaseOrderApi,
} from "@/redux/slices/procurementApiSlice";
import { useGetItemsQuery } from "@/redux/slices/inventoryApiSlice";
import { Loader2, Plus, X } from "lucide-react";
import OrdersTab, { OrderStatus } from "@/components/Inventory/OrdersTab";
import SuppliersTab, { howTheyOrder } from "@/components/Inventory/SuppliersTab";
import SupplierForm from "@/components/Inventory/SupplierForm";
import SmartPOModal from "@/components/Inventory/SmartPOModal";
import { TModal } from "@/components/ui/TModal";
import CreatePurchaseOrderModal from "@/components/Inventory/CreatePurchaseOrderModal";
import SupplierMarketplaceSection, { type MarketplaceSupplier } from "@/components/Inventory/SupplierMarketplaceSection";
import MarketplacePOModal from "@/components/Inventory/MarketplacePOModal";
import type { SupplierItemApi } from "@/redux/slices/supplierApiSlice";
import { showToast } from "@/lib/toast";
import { formatRupees } from "@/lib/pricing";
import { formatPONumber } from "@/lib/poNumber";
import NumberInput from "@/components/ui/NumberInput";

const OVERLAY = "bg-black/40 p-4 overflow-y-auto";
const PRIMARY_BTN =
  "inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#D3232A] px-4 text-sm font-semibold text-white hover:bg-[#b01e23] transition-colors";
const TEXT_BTN = "h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors";
const CLOSE_BTN = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900";
const INPUT = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none";

// Helper for timestamped batch numbers: e.g. BCH-20260727-1237-483
function generateTimestampBatchNo(category?: string): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const prefix = category ? category.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 3) : "BCH";
  const rand = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${yyyy}${mm}${dd}-${hh}${min}-${rand}`;
}

export default function ProcurementPage() {
  const { activeBranch, loading: branchLoading } = useBranch();
  const user = useAppSelector((state) => state.auth.user);
  const canManageVendors = !user || user.role === "BUSINESS_OWNER" || user.role === "MANAGER" || user.role === "SUPER_ADMIN";

  const searchParams = useSearchParams();
  const tabParam = searchParams?.get("tab");

  const tabFromParam = (param: string | null | undefined) =>
    param === "suppliers" ? "SUPPLIERS" : param === "marketplace" ? "MARKETPLACE" : "POS";
  const [activeTab, setActiveTab] = useState<"POS" | "SUPPLIERS" | "MARKETPLACE">(() => tabFromParam(tabParam));
  // Follow ?tab= when the URL changes; clicking a tab still switches without touching the URL
  const [syncedTabParam, setSyncedTabParam] = useState(tabParam);
  if (tabParam !== syncedTabParam) {
    setSyncedTabParam(tabParam);
    setActiveTab(tabFromParam(tabParam));
  }

  // RTK Queries
  const { data: suppliers = [], isLoading: isLoadingSuppliers } = useGetSuppliersQuery(undefined, { skip: !activeBranch });
  const { data: purchaseOrders = [], isLoading: isLoadingPOs, refetch: refetchPOs } = useGetPurchaseOrdersQuery(undefined, { skip: !activeBranch });
  const { data: inventoryData } = useGetItemsQuery(undefined, { skip: !activeBranch });
  const items = useMemo(() => inventoryData?.items || [], [inventoryData]);

  // Mutations
  const [deleteSupplier, { isLoading: isDeletingSupplier }] = useDeleteSupplierMutation();
  const [receivePOItem, { isLoading: isReceiving }] = useReceivePOItemMutation();
  const [cancelPurchaseOrder, { isLoading: isCancellingPO }] = useCancelPurchaseOrderMutation();
  const [closePurchaseOrder, { isLoading: isClosingPO }] = useClosePurchaseOrderMutation();

  // Modals state
  const [showAddSupplierModal, setShowAddSupplierModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierApi | null>(null);
  const [showSmartPOModal, setShowSmartPOModal] = useState(false);
  const [showCreateCustomPOModal, setShowCreateCustomPOModal] = useState(false);
  const [prefilledSupplierId, setPrefilledSupplierId] = useState<string | null>(null);
  // Marketplace suppliers are ordered from here only, never through the normal vendor dropdown
  const [marketplaceOrder, setMarketplaceOrder] = useState<{
    supplier: MarketplaceSupplier;
    items: SupplierItemApi[];
    initialQuantities?: Record<string, number>;
  } | null>(null);
  const [receivingPO, setReceivingPO] = useState<PurchaseOrderApi | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<SupplierApi | null>(null);
  const [viewingSupplier, setViewingSupplier] = useState<SupplierApi | null>(null);
  // Shown once, when Alayn made the password for a supplier's new login
  const [newLogin, setNewLogin] = useState<SupplierApi | null>(null);

  const isAllOutlets = activeBranch?.id === "all";

  const lowStockItems = useMemo(() => {
    return items.filter((i) => (i.currentStock || 0) <= i.reorderThreshold);
  }, [items]);

  const [receiveItemInputs, setReceiveItemInputs] = useState<{
    [itemId: string]: {
      receivedQuantity: number;
      damagedQuantity: number;
      batchNumber: string;
      expiryDate: string;
    };
  }>({});

  // Cancel (nothing received yet) / Close short (partially received) confirmation
  const [poAction, setPoAction] = useState<{ po: PurchaseOrderApi; mode: "CANCEL" | "CLOSE" } | null>(null);
  const [poActionReason, setPoActionReason] = useState("");

  const handleConfirmPoAction = async () => {
    if (!poAction) return;
    const payload = { id: poAction.po.id, reason: poActionReason.trim() || undefined };
    try {
      if (poAction.mode === "CANCEL") {
        await cancelPurchaseOrder(payload).unwrap();
      } else {
        await closePurchaseOrder(payload).unwrap();
      }
      setPoAction(null);
      refetchPOs();
    } catch {
      // The error message is shown by rtkQueryToastMiddleware
    }
  };

  const handleDeleteSupplierConfirm = async () => {
    if (!deletingSupplier) return;
    try {
      await deleteSupplier(deletingSupplier.id).unwrap();
      setDeletingSupplier(null);
    } catch {
      // The error message is shown by rtkQueryToastMiddleware
    }
  };

  const openNewOrder = (supplierId: string | null) => {
    setPrefilledSupplierId(supplierId);
    setShowCreateCustomPOModal(true);
  };

  const handleOpenReceive = (po: PurchaseOrderApi) => {
    setReceivingPO(po);
    const initialInputs: {
      [itemId: string]: {
        receivedQuantity: number;
        damagedQuantity: number;
        batchNumber: string;
        expiryDate: string;
      };
    } = {};

    po.items.forEach((item) => {
      // Still expected = ordered − already accepted − already rejected as damaged
      const remaining = Math.max(
        0,
        (item.orderedQuantity || 0) - (item.receivedQuantity || 0) - (item.damagedQuantity || 0)
      );
      const prefillQty =
        item.dispatchedQuantity && item.dispatchedQuantity > 0
          ? Math.min(item.dispatchedQuantity, remaining)
          : remaining;

      initialInputs[item.itemId] = {
        receivedQuantity: prefillQty,
        damagedQuantity: 0,
        batchNumber: generateTimestampBatchNo(item.item?.category),
        expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      };
    });
    setReceiveItemInputs(initialInputs);
  };

  const handleConfirmReceive = async () => {
    if (!receivingPO) return;

    for (const input of Object.values(receiveItemInputs)) {
      const qty = Number(input.receivedQuantity);
      const damaged = Number(input.damagedQuantity || 0);
      if (!Number.isFinite(qty) || !Number.isFinite(damaged) || qty < 0 || damaged < 0) {
        return showToast.error("Check the quantities", "Received and damaged must be 0 or more.");
      }
      if (qty > 0 && !input.expiryDate) {
        return showToast.error("Use-by date missing", "Fill in the use-by date for everything you received.");
      }
    }

    const itemsPayload = Object.entries(receiveItemInputs)
      .filter(([, input]) => Number(input.receivedQuantity) > 0 || Number(input.damagedQuantity) > 0)
      .map(([itemId, input]) => ({
        itemId,
        receivedQuantity: Number(input.receivedQuantity || 0),
        damagedQuantity: Number(input.damagedQuantity || 0),
        batchNumber: input.batchNumber.trim() || generateTimestampBatchNo(),
        expiryDate: input.expiryDate,
      }));

    if (itemsPayload.length === 0) return showToast.error("Nothing entered", "Fill in how much arrived for at least one item.");

    try {
      await receivePOItem({ id: receivingPO.id, items: itemsPayload }).unwrap();
      setReceivingPO(null);
      refetchPOs();
    } catch {
      // The error message is shown by rtkQueryToastMiddleware
    }
  };

  return (
    <>
      <div className="mx-auto flex h-full max-w-[1500px] flex-col gap-6 pb-12">
        <PageHeader
          title={activeTab === "MARKETPLACE" ? "Marketplace" : activeTab === "SUPPLIERS" ? "Suppliers" : "Purchase orders"}
          subtitle={
            activeTab === "MARKETPLACE"
              ? "Compare what suppliers charge and order from them"
              : activeTab === "SUPPLIERS"
              ? "The people you buy from"
              : "What you have ordered and what has arrived"
          }
          actions={
            activeTab === "SUPPLIERS" ? (
              <button id="add-supplier-btn" onClick={() => setShowAddSupplierModal(true)} className={PRIMARY_BTN}>
                <Plus className="h-4 w-4" /> Add supplier
              </button>
            ) : activeTab === "POS" ? (
              <>
                {lowStockItems.length > 0 && (
                  <button
                    id="smart-po-procurement-btn"
                    onClick={() => setShowSmartPOModal(true)}
                    className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    Order low items ({lowStockItems.length})
                  </button>
                )}
                <button id="add-custom-po-btn" onClick={() => openNewOrder(null)} className={PRIMARY_BTN}>
                  <Plus className="h-4 w-4" /> New order
                </button>
              </>
            ) : undefined
          }
        />

        <InventoryNavTabs />

        {activeTab === "POS" && (
          <OrdersTab
            orders={purchaseOrders}
            loading={isLoadingPOs || branchLoading}
            isAllOutlets={isAllOutlets}
            canCancel={canManageVendors}
            onReceive={handleOpenReceive}
            onStop={(po, mode) => {
              setPoAction({ po, mode });
              setPoActionReason("");
            }}
          />
        )}

        {activeTab === "SUPPLIERS" && (
          <SuppliersTab
            suppliers={suppliers}
            orders={purchaseOrders}
            loading={isLoadingSuppliers || branchLoading}
            isAllOutlets={isAllOutlets}
            onView={setViewingSupplier}
            onOrder={(s) => openNewOrder(s.id)}
            onAdd={() => setShowAddSupplierModal(true)}
          />
        )}

        {/* TAB 3: MARKETPLACE */}
        {activeTab === "MARKETPLACE" && (
          <SupplierMarketplaceSection
            inventoryItems={items}
            onOrderPO={(supplier, catalogItems, initialQuantities) =>
              setMarketplaceOrder({ supplier, items: catalogItems, initialQuantities })
            }
          />
        )}

        <TModal open={showAddSupplierModal} className={OVERLAY}>
          {showAddSupplierModal && (
            <SupplierForm
              outletId={activeBranch?.id}
              onClose={() => setShowAddSupplierModal(false)}
              onSaved={(saved) => {
                setShowAddSupplierModal(false);
                if (saved?.initialPassword) setNewLogin(saved);
              }}
            />
          )}
        </TModal>

        <TModal open={!!editingSupplier} className={OVERLAY}>
          {editingSupplier && (
            <SupplierForm supplier={editingSupplier} onClose={() => setEditingSupplier(null)} onSaved={() => setEditingSupplier(null)} />
          )}
        </TModal>

        <TModal open={!!newLogin} className={OVERLAY}>
          {newLogin && (
            <div role="dialog" aria-modal="true" aria-labelledby="new-login-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2 id="new-login-title" className="text-lg font-semibold text-slate-900">Login for {newLogin.name}</h2>
              <p className="mt-1 text-sm text-slate-600">Send these to the supplier now. The password isn&apos;t shown again.</p>
              <dl className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-sm">
                <div>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="select-all break-all font-semibold text-slate-900">{newLogin.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Password</dt>
                  <dd className="select-all break-all font-mono font-semibold text-slate-900">{newLogin.initialPassword}</dd>
                </div>
              </dl>
              <button onClick={() => setNewLogin(null)} className="mt-5 h-10 w-full rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-700">
                I&apos;ve saved it
              </button>
            </div>
          )}
        </TModal>

        {/* MODAL 3: RECEIVE PO ITEMS */}
        <TModal open={!!receivingPO} className={OVERLAY}>
          {receivingPO && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="receive-title"
              className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
                <div>
                  <h2 id="receive-title" className="text-lg font-semibold tracking-tight text-slate-900">
                    Receive from {receivingPO.actualSupplier?.name || "supplier"}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {formatPONumber(receivingPO) && <span className="tabular-nums">{formatPONumber(receivingPO)}. </span>}
                    Check the delivery and correct any number that is different.
                  </p>
                </div>
                <button onClick={() => setReceivingPO(null)} aria-label="Close" className={CLOSE_BTN}>
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {(receivingPO.status === "DISPATCHED" || receivingPO.status === "PARTIALLY_DISPATCHED") && (
                  <div className="space-y-1 border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-700 sm:px-6">
                    <p>
                      {receivingPO.status === "DISPATCHED" ? "The supplier has sent the whole order." : "The supplier has sent part of this order."} The
                      amounts below are what they say they sent.
                    </p>
                    {receivingPO.supplierNotes && <p>Their note: {receivingPO.supplierNotes}</p>}
                    {receivingPO.expectedNextDeliveryDate && (
                      <p>
                        Next delivery expected{" "}
                        {new Date(receivingPO.expectedNextDeliveryDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      </p>
                    )}
                  </div>
                )}

                <ul className="divide-y divide-slate-100">
                  {receivingPO.items.map((poItem) => {
                    const input = receiveItemInputs[poItem.itemId];
                    if (!input) return null;
                    const got = poItem.receivedQuantity || 0;
                    const damaged = poItem.damagedQuantity || 0;
                    const unit = poItem.item?.unit || "";
                    const name = poItem.item?.name || "Item";
                    const stillExpected = Math.max(0, (poItem.orderedQuantity || 0) - got - damaged);
                    const change = (patch: Partial<typeof input>) =>
                      setReceiveItemInputs((prev) => ({ ...prev, [poItem.itemId]: { ...(prev[poItem.itemId] ?? input), ...patch } }));
                    return (
                      <li key={poItem.id} className="px-4 py-4 sm:px-6">
                        <p className="text-sm font-semibold text-slate-900">{name}</p>
                        <p className="text-xs tabular-nums text-slate-500">
                          Ordered {poItem.orderedQuantity} {unit}
                          {got > 0 && ` · ${got} already received`}
                          {damaged > 0 && ` · ${damaged} damaged before`}
                          {(got > 0 || damaged > 0) && ` · ${stillExpected} still to come`}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          <label className="text-xs font-medium text-slate-600">
                            Received{unit && ` (${unit})`}
                            <NumberInput
                              min={0}
                              aria-label={`${name}: received`}
                              value={input.receivedQuantity}
                              onChange={(receivedQuantity) => change({ receivedQuantity })}
                              className={`${INPUT} mt-1 font-semibold`}
                            />
                          </label>
                          <label className="text-xs font-medium text-slate-600">
                            Damaged{unit && ` (${unit})`}
                            <NumberInput
                              min={0}
                              aria-label={`${name}: damaged`}
                              value={input.damagedQuantity}
                              onChange={(damagedQuantity) => change({ damagedQuantity })}
                              className={`${INPUT} mt-1`}
                            />
                          </label>
                          <label className="col-span-2 text-xs font-medium text-slate-600 sm:col-span-1">
                            Use by
                            <input
                              type="date"
                              aria-label={`${name}: use-by date`}
                              value={input.expiryDate}
                              onChange={(e) => change({ expiryDate: e.target.value })}
                              className={`${INPUT} mt-1`}
                            />
                          </label>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-6">
                  Damaged items aren&apos;t added to your stock. Alayn fills in a use-by date 90 days away, so change it for fresh food.
                </p>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
                <button type="button" onClick={() => setReceivingPO(null)} className={TEXT_BTN}>Cancel</button>
                <button type="button" onClick={handleConfirmReceive} disabled={isReceiving} className={`${PRIMARY_BTN} disabled:opacity-50`}>
                  {isReceiving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Add to stock
                </button>
              </div>
            </div>
          )}
        </TModal>

        {/* MODAL 4: 1-CLICK SMART PO GENERATOR */}
        <TModal open={showSmartPOModal && !!activeBranch} className={OVERLAY}>
          {activeBranch && (
            <SmartPOModal
              outletId={activeBranch.id}
              lowStockItems={lowStockItems}
              onClose={() => {
                setShowSmartPOModal(false);
                setPrefilledSupplierId(null);
              }}
              onSuccess={() => {
                setShowSmartPOModal(false);
                setPrefilledSupplierId(null);
                refetchPOs();
              }}
            />
          )}
        </TModal>

        {/* MODAL 4C: ORDER FROM A MARKETPLACE SUPPLIER */}
        <TModal open={Boolean(marketplaceOrder && activeBranch)} className={OVERLAY}>
          {marketplaceOrder && activeBranch && (
            <MarketplacePOModal
              outletId={activeBranch.id}
              supplier={marketplaceOrder.supplier}
              catalogItems={marketplaceOrder.items}
              initialQuantities={marketplaceOrder.initialQuantities}
              inventoryItems={items}
              onClose={() => setMarketplaceOrder(null)}
              onSuccess={() => {
                setMarketplaceOrder(null);
                refetchPOs();
              }}
            />
          )}
        </TModal>

        {/* MODAL 4B: CREATE CUSTOM PURCHASE ORDER MODAL */}
        <TModal open={Boolean(showCreateCustomPOModal && activeBranch)} className={OVERLAY}>
          {showCreateCustomPOModal && activeBranch && (
            <CreatePurchaseOrderModal
              outletId={activeBranch.id}
              allItems={items}
              prefilledSupplierId={prefilledSupplierId}
              onClose={() => {
                setShowCreateCustomPOModal(false);
                setPrefilledSupplierId(null);
              }}
              onSuccess={() => {
                setShowCreateCustomPOModal(false);
                setPrefilledSupplierId(null);
                refetchPOs();
              }}
            />
          )}
        </TModal>

        {/* MODAL: CANCEL / CLOSE PURCHASE ORDER */}
        <TModal open={!!poAction} className={OVERLAY}>
          {poAction && (
            <div role="dialog" aria-modal="true" aria-labelledby="stop-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2 id="stop-title" className="text-lg font-semibold text-slate-900">
                {poAction.mode === "CANCEL" ? "Cancel" : "Close"} the order from {poAction.po.actualSupplier?.name || "this supplier"}?
              </h2>
              {formatPONumber(poAction.po) && <p className="text-sm tabular-nums text-slate-500">{formatPONumber(poAction.po)}</p>}
              <p className="mt-3 text-sm text-slate-600">
                {poAction.mode === "CANCEL"
                  ? poAction.po.actualSupplier?.type === "ONLINE"
                    ? "The supplier will see that it is cancelled."
                    : "Ring the supplier too. Alayn can't tell them for you."
                  : "The rest of this order won't be expected any more. What you already received stays in your stock."}
              </p>
              <label htmlFor="stop-reason" className="mb-1.5 mt-4 block text-sm font-medium text-slate-700">Reason (optional)</label>
              <input
                id="stop-reason"
                type="text"
                value={poActionReason}
                onChange={(e) => setPoActionReason(e.target.value)}
                maxLength={500}
                placeholder={poAction.mode === "CANCEL" ? "Ordered by mistake" : "Supplier has run out"}
                className={INPUT}
              />
              <div className="mt-6 flex justify-end gap-2">
                <button onClick={() => setPoAction(null)} className={TEXT_BTN}>Keep order</button>
                <button onClick={handleConfirmPoAction} disabled={isCancellingPO || isClosingPO} className={`${PRIMARY_BTN} disabled:opacity-50`}>
                  {isCancellingPO || isClosingPO ? "Saving…" : poAction.mode === "CANCEL" ? "Cancel order" : "Close order"}
                </button>
              </div>
            </div>
          )}
        </TModal>

        <TModal open={!!deletingSupplier} className={OVERLAY}>
          {deletingSupplier && (
            <div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2 id="delete-title" className="text-lg font-semibold text-slate-900">Delete {deletingSupplier.name}?</h2>
              <p className="mt-2 text-sm text-slate-600">You won&apos;t be able to order from them any more. This can&apos;t be undone.</p>
              <div className="mt-6 flex justify-end gap-2">
                <button onClick={() => setDeletingSupplier(null)} className={TEXT_BTN}>Keep supplier</button>
                <button onClick={handleDeleteSupplierConfirm} disabled={isDeletingSupplier} className={`${PRIMARY_BTN} disabled:opacity-50`}>
                  {isDeletingSupplier ? "Deleting…" : "Delete"}
                </button>
              </div>
            </div>
          )}
        </TModal>

        <TModal open={!!viewingSupplier} onClose={() => setViewingSupplier(null)} className={OVERLAY}>
          {viewingSupplier && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="supplier-title"
              className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
                <div className="min-w-0">
                  <h2 id="supplier-title" className="text-lg font-semibold tracking-tight text-slate-900">{viewingSupplier.name}</h2>
                  <p className="mt-0.5 text-sm text-slate-500">
                    {[viewingSupplier.category, howTheyOrder(viewingSupplier), isAllOutlets && viewingSupplier.outlet?.name].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button onClick={() => setViewingSupplier(null)} aria-label="Close" className={CLOSE_BTN}>
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                <dl className="grid grid-cols-[6rem_minmax(0,1fr)] gap-y-2 text-sm">
                  <dt className="text-slate-500">Contact</dt>
                  <dd className="text-slate-900">{viewingSupplier.contactPerson}</dd>
                  <dt className="text-slate-500">Phone</dt>
                  <dd><a href={`tel:${viewingSupplier.phone}`} className="text-slate-900 underline-offset-2 hover:underline">{viewingSupplier.phone}</a></dd>
                  <dt className="text-slate-500">Email</dt>
                  <dd className="break-words"><a href={`mailto:${viewingSupplier.email}`} className="text-slate-900 underline-offset-2 hover:underline">{viewingSupplier.email}</a></dd>
                  <dt className="text-slate-500">Address</dt>
                  <dd className="text-slate-900">{viewingSupplier.address}</dd>
                </dl>

                <h3 className="mb-1 mt-6 text-sm font-semibold text-slate-900">Latest orders</h3>
                {(() => {
                  const theirs = purchaseOrders.filter((p) => p.supplierId === viewingSupplier.id || p.actualSupplier?.id === viewingSupplier.id);
                  if (theirs.length === 0) return <p className="text-sm text-slate-500">You haven&apos;t ordered from them yet.</p>;
                  return (
                    <ul className="divide-y divide-slate-100">
                      {theirs.slice(0, 3).map((po) => (
                        <li key={po.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                          <span className="min-w-0">
                            <span className="block text-slate-900">
                              {po.createdAt && new Date(po.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                            </span>
                            <span className="block truncate text-xs tabular-nums text-slate-500">{formatPONumber(po)}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-3">
                            <span className="font-semibold tabular-nums text-slate-900">{formatRupees(po.totalAmountPaise / 100)}</span>
                            <OrderStatus status={po.status} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
                {canManageVendors && (
                  <>
                    <button
                      onClick={() => {
                        setEditingSupplier(viewingSupplier);
                        setViewingSupplier(null);
                      }}
                      className={TEXT_BTN}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        setDeletingSupplier(viewingSupplier);
                        setViewingSupplier(null);
                      }}
                      className="h-10 rounded-xl px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  </>
                )}
                <button
                  onClick={() => {
                    openNewOrder(viewingSupplier.id);
                    setViewingSupplier(null);
                  }}
                  className={`${PRIMARY_BTN} ml-auto`}
                >
                  New order
                </button>
              </div>
            </div>
          )}
        </TModal>
      </div>
    </>
  );
}
