"use client";

import { useState, type FormEvent } from "react";
import { Loader2, X } from "lucide-react";
import { useTabsPill } from "@/lib/useTabsPill";
import { apiErrorMessage } from "@/lib/apiError";
import { useCreateSupplierMutation, useUpdateSupplierMutation, type SupplierApi } from "@/redux/slices/procurementApiSlice";

const CATEGORIES = ["Dairy", "Produce", "Meat & Poultry", "Beverages", "Bakery", "Syrups & Sauces", "Packaging", "Frozen Goods", "General"];
const FIELD = "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none";
const LABEL = "mb-1.5 block text-sm font-medium text-slate-700";

interface Props {
  /** Leave out to add a new supplier */
  supplier?: SupplierApi;
  outletId?: string;
  onClose: () => void;
  onSaved: (saved: SupplierApi) => void;
}

export default function SupplierForm({ supplier, outletId, onClose, onSaved }: Props) {
  const [createSupplier, { isLoading: isCreating }] = useCreateSupplierMutation();
  const [updateSupplier, { isLoading: isUpdating }] = useUpdateSupplierMutation();
  const busy = isCreating || isUpdating;
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: supplier?.name ?? "",
    contactPerson: supplier?.contactPerson ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    category: supplier?.category ?? "General",
  });
  const [type, setType] = useState<"ONLINE" | "OFFLINE">("OFFLINE");
  const [password, setPassword] = useState("");
  const typeBarRef = useTabsPill(type);

  const categories = CATEGORIES.includes(form.category) ? CATEGORIES : [form.category, ...CATEGORIES];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const saved = supplier
        ? await updateSupplier({ id: supplier.id, data: form }).unwrap()
        : await createSupplier({ ...form, type, password, ...(outletId && outletId !== "all" ? { outletId } : {}) }).unwrap();
      onSaved(saved);
    } catch (err) {
      setError(apiErrorMessage(err, "Couldn't save the supplier. Please try again."));
    }
  };

  const text = (key: "name" | "contactPerson" | "phone" | "email", label: string, inputType: string, placeholder: string) => (
    <div>
      <label htmlFor={`supplier-${key}`} className={LABEL}>{label}</label>
      <input
        id={`supplier-${key}`}
        required
        type={inputType}
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className={FIELD}
      />
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-form-title"
      className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
        <h2 id="supplier-form-title" className="text-lg font-semibold tracking-tight text-slate-900">
          {supplier ? `Edit ${supplier.name}` : "Add supplier"}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={submit} method="post" className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800">{error}</p>}

          {!supplier && (
            <div>
              <p className={LABEL}>How do they take orders?</p>
              <div ref={typeBarRef} role="group" aria-label="How do they take orders?" className="relative inline-flex rounded-xl bg-slate-100 p-1">
                <span className="t-tabs-pill shadow-2xs" aria-hidden="true" />
                {([["OFFLINE", "By phone"], ["ONLINE", "In Alayn"]] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={type === key}
                    onClick={() => setType(key)}
                    className={`relative z-[1] h-9 rounded-lg px-4 text-sm font-semibold transition-colors ${type === key ? "text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {type === "OFFLINE"
                  ? "Alayn keeps a record of the order. You ring or message the supplier yourself."
                  : "The supplier gets their own login, sees your orders and marks what they send."}
              </p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {text("name", "Company name", "text", "Amul Dairy")}
            <div>
              <label htmlFor="supplier-category" className={LABEL}>What they sell</label>
              <select id="supplier-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={FIELD}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            {text("contactPerson", "Contact person", "text", "Rajesh Kumar")}
            {text("phone", "Phone", "tel", "+91 98765 43210")}
            {text("email", "Email", "email", "orders@example.com")}
            {!supplier && type === "ONLINE" && (
              <div>
                <label htmlFor="supplier-password" className={LABEL}>Password for their login</label>
                <input
                  id="supplier-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Leave empty and Alayn makes one"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={FIELD}
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="supplier-address" className={LABEL}>Address</label>
              <textarea id="supplier-address" required rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={FIELD} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-6">
          <button type="button" onClick={onClose} className="h-10 rounded-xl px-4 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#D3232A] px-5 text-sm font-semibold text-white hover:bg-[#b01e23] disabled:opacity-50">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {supplier ? "Save" : "Add supplier"}
          </button>
        </div>
      </form>
    </div>
  );
}
