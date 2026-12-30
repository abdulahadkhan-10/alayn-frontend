import { ChevronLeft, ChevronRight } from "lucide-react";

const BTN =
  "h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors";

/** "1–10 of 34 orders", with previous/next only when there is more than one page. */
export default function Pager({ page, pageSize, total, noun, onPage }: {
  page: number;
  pageSize: number;
  total: number;
  /** Plural, e.g. "orders" */
  noun: string;
  onPage: (page: number) => void;
}) {
  const pages = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize;
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-600 sm:px-5">
      <span className="tabular-nums">
        {pages > 1 ? `${start + 1}–${Math.min(start + pageSize, total)} of ${total} ${noun}` : `${total} ${total === 1 ? noun.replace(/s$/, "") : noun}`}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={BTN}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="tabular-nums">Page {page} of {pages}</span>
          <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)} className={BTN}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
