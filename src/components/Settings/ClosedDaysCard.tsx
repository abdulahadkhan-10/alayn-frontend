"use client";

import { useState, type FormEvent } from "react";
import { istDay } from "@/lib/reportQuery";
import { useAddClosedDaysMutation, useRemoveClosedDaysMutation } from "@/redux/slices/holidayApiSlice";

type ClosedDay = { id: string; name: string; date: string };
export type Closure = { ids: string[]; name: string; from: string; to: string };

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);

/** The server keeps one row per day. Today onwards, days in a row with the same reason become one closure. */
export function upcomingClosures(days: ClosedDay[], today = istDay()): Closure[] {
  const closures: Closure[] = [];
  for (const { id, name, date } of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    const day = date.slice(0, 10);
    if (day < today) continue;
    const last = closures[closures.length - 1];
    if (last && last.name === name && addDays(last.to, 1) === day) {
      last.ids.push(id);
      last.to = day;
    } else {
      closures.push({ ids: [id], name, from: day, to: day });
    }
  }
  return closures;
}

const DATES = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const closureDates = ({ from, to }: Pick<Closure, "from" | "to">) => DATES.formatRange(new Date(from), new Date(to));

type Props = {
  /** undefined while loading */
  closures?: Closure[];
  loadFailed: boolean;
  allOutlets: boolean;
  canEdit: boolean;
  fieldClass: string;
  labelClass: string;
  buttonClass: string;
};

export default function ClosedDaysCard({ closures, loadFailed, allOutlets, canEdit, fieldClass, labelClass, buttonClass }: Props) {
  const today = istDay();
  const [form, setForm] = useState({ name: "", startDate: "", endDate: "" });
  const [addClosedDays, { isLoading: isAdding }] = useAddClosedDaysMutation();
  const [removeClosedDays, { isLoading: isRemoving }] = useRemoveClosedDaysMutation();

  if (allOutlets) {
    return <p className="text-sm text-slate-600">Choose one outlet at the top of the page to see or add its closed days.</p>;
  }

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await addClosedDays({ ...form, name: form.name.trim() }).unwrap();
      setForm({ name: "", startDate: "", endDate: "" });
    } catch {
      // The app-wide message already says what went wrong
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="space-y-1 text-sm text-slate-600">
        <p>
          On these days the sales forecast expects no sales, and staff are asked to confirm before clocking in. It doesn&apos;t stop
          orders from the POS or table QR codes.
        </p>
        <p className="font-semibold text-slate-900">Open on a festival? Don&apos;t add it here.</p>
      </div>

      {loadFailed ? (
        <p className="text-sm text-rose-700">Couldn&apos;t load your closed days. Refresh the page to try again.</p>
      ) : (
        closures && closures.length > 0 && (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
            {closures.map((c) => (
              <li key={c.ids[0]} className="flex items-center justify-between gap-4 py-2 pl-4 pr-2">
                <span className="min-w-0 text-sm">
                  <span className="block break-words font-bold text-slate-900">{c.name}</span>
                  <span className="block text-slate-600">{closureDates(c)}</span>
                </span>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Remove ${c.name}, ${closureDates(c)}`}
                    disabled={isRemoving}
                    onClick={() => removeClosedDays(c.ids)}
                    className="min-h-10 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="closed-from" className={labelClass}>First day closed</label>
              <input
                id="closed-from"
                type="date"
                required
                min={today}
                value={form.startDate}
                onChange={(e) => {
                  const startDate = e.target.value;
                  setForm({ ...form, startDate, endDate: form.endDate < startDate ? startDate : form.endDate });
                }}
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor="closed-to" className={labelClass}>Last day closed</label>
              {/* The server saves one row per day, so a mistyped year must not create thousands */}
              <input
                id="closed-to"
                type="date"
                required
                min={form.startDate || today}
                max={form.startDate ? addDays(form.startDate, 90) : undefined}
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={fieldClass}
              />
            </div>
          </div>
          <div>
            <label htmlFor="closed-reason" className={labelClass}>Reason</label>
            <input
              id="closed-reason"
              type="text"
              required
              pattern=".*\S.*"
              title="Type a reason"
              maxLength={60}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={fieldClass}
              placeholder="Kitchen repairs"
            />
            <p className="mt-1 text-sm text-slate-500">Staff see this if they clock in on that day.</p>
          </div>
          <button type="submit" disabled={isAdding} className={buttonClass}>
            {isAdding ? "Saving..." : "Save"}
          </button>
        </form>
      )}
    </div>
  );
}
