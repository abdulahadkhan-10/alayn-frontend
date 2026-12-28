"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

type Tab = { id: string; name: string; count: number };
type Props = { tabs: Tab[]; selectedId: string; onSelect: (id: string) => void };

// Two rows on wide screens; one on tablets and phones, where the dishes need the height. Matches the max-h classes below
const maxRows = () => (window.matchMedia("(min-width: 80rem)").matches ? 2 : 1);
const TAB = "h-9 any-pointer-coarse:h-11 px-3 rounded-lg text-[13px] whitespace-nowrap transition flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#D3232A]";
const tone = (selected: boolean) =>
  selected ? "bg-[#1B2A4A] text-white font-semibold" : "text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900";

/** Menu categories, wrapped onto rows. When they don't fit, "More" opens the rest: nothing hides off the side. */
export default function CategoryBar({ tabs, selectedId, onSelect }: Props) {
  const rowsRef = useRef<HTMLDivElement>(null);
  const [firstHidden, setFirstHidden] = useState(Infinity);
  const [isOpen, setIsOpen] = useState(false);

  useLayoutEffect(() => {
    const el = rowsRef.current;
    if (!el) return;
    const measure = () => {
      const tops = Array.from(el.children, (child) => (child as HTMLElement).offsetTop);
      const cutoff = [...new Set(tops)].sort((a, b) => a - b)[maxRows()];
      setFirstHidden(cutoff === undefined ? Infinity : tops.indexOf(cutoff));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [tabs]);

  const overflows = firstHidden < tabs.length;
  const collapsed = overflows && !isOpen;
  // A picked category that is folded away still shows, on the More button
  const foldedPick = collapsed ? tabs.slice(firstHidden).find((t) => t.id === selectedId) : undefined;

  return (
    <div className="flex items-end gap-1.5 border-t border-slate-100 px-3 py-2">
      <div
        ref={rowsRef}
        id="pos-categories"
        role="group"
        aria-label="Menu categories"
        className={`flex min-w-0 flex-1 flex-wrap gap-1.5 overflow-hidden ${isOpen ? "" : "max-h-9 any-pointer-coarse:max-h-11 xl:max-h-[78px] xl:any-pointer-coarse:max-h-[94px]"}`}
      >
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={selectedId === tab.id}
            onClick={() => {
              onSelect(tab.id);
              setIsOpen(false);
            }}
            className={`${TAB} max-w-full ${tone(selectedId === tab.id)} ${collapsed && i >= firstHidden ? "invisible" : ""}`}
          >
            <span className="truncate">{tab.name}</span>
            <span className={`tabular-nums text-xs ${selectedId === tab.id ? "text-white/75" : "text-slate-500"}`}>{tab.count}</span>
          </button>
        ))}
      </div>
      {overflows && (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="pos-categories"
          onClick={() => setIsOpen(!isOpen)}
          className={`${TAB} max-w-[45%] shrink-0 border ${foldedPick ? `border-transparent ${tone(true)}` : "border-slate-200 bg-white font-semibold text-slate-800 hover:border-slate-300"}`}
        >
          <span className="truncate">{isOpen ? "Less" : foldedPick ? foldedPick.name : `More (${tabs.length - firstHidden})`}</span>
          <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
