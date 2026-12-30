import { RefreshCw } from "lucide-react";

/** Shown instead of a list when it could not be fetched, so a failure never looks like "nothing here". */
export default function LoadError({ what, onRetry, busy }: { what: string; onRetry: () => void; busy?: boolean }) {
  return (
    <div role="alert" className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
      <p className="text-base font-semibold text-slate-900">Couldn&apos;t load {what}</p>
      <p className="mt-1 text-sm text-slate-500">Check your internet connection, then try again.</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={busy}
        className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} /> Try again
      </button>
    </div>
  );
}
