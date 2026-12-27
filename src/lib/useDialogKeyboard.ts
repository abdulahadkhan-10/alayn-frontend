import { useEffect, useState, type KeyboardEvent } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard and screen-reader behaviour for a pop-up: focus moves in when it opens and back when it
 * closes, Tab stays inside, Escape closes it (only when `onClose` is given). Spread on the panel.
 */
export function useDialogKeyboard(open: boolean, onClose?: () => void) {
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || !panel) return;
    const opener = document.activeElement as HTMLElement | null;
    panel.setAttribute("aria-label", panel.querySelector("h1, h2, h3, h4")?.textContent || "Dialog");
    // An autoFocus field inside the pop-up keeps the focus it already took
    if (!panel.contains(opener)) panel.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, [open, panel]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented) return;
    if (e.key === "Escape" && onClose) {
      e.stopPropagation();
      onClose();
    }
    if (e.key !== "Tab") return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length);
    if (items.length === 0) return e.preventDefault();
    const [first, last] = [items[0], items[items.length - 1]];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === e.currentTarget)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return { ref: setPanel, onKeyDown, role: "dialog", "aria-modal": true, tabIndex: -1 } as const;
}
