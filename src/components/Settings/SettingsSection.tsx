import type { ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

type SettingsSectionProps = {
  id: string;
  icon: LucideIcon;
  title: string;
  /** One plain sentence: what this setting changes */
  help: string;
  /** What is saved right now, shown while closed */
  value?: string;
  /** Marks the value as something the owner still has to fill in */
  attention?: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

/** One row of the settings list. Closed it reads as a summary; open it shows the controls. */
export default function SettingsSection({ id, icon: Icon, title, help, value, attention, open, onToggle, children }: SettingsSectionProps) {
  return (
    <section>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`setting-${id}`}
          onClick={onToggle}
          className="flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1B2A4A]"
        >
          <Icon className="h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
          <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-center sm:justify-between">
            <span className="min-w-0">
              <span className="block text-sm font-bold text-slate-900">{title}</span>
              <span className="block text-sm font-normal text-slate-500">{help}</span>
            </span>
            {value && (
              <span className={`shrink-0 text-sm font-semibold ${attention ? "text-amber-700" : "text-slate-800"}`}>{value}</span>
            )}
          </span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </h2>
      <div id={`setting-${id}`} hidden={!open}>
        <div className="px-5 pb-6 pt-1 sm:pl-14">{children}</div>
      </div>
    </section>
  );
}

type OptionProps = { name: string; title: string; description: string; checked: boolean; onSelect: () => void };

/** One choice in a "pick one" setting. Choosing only marks it; the section's Save button applies it. */
export function SettingsOption({ name, title, description, checked, onSelect }: OptionProps) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
        checked ? "border-[#1B2A4A] bg-slate-50" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="mt-0.5 h-4 w-4 shrink-0 accent-[#1B2A4A]" />
      <span>
        <span className="block text-sm font-bold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-600">{description}</span>
      </span>
    </label>
  );
}
