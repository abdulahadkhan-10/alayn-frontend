import type { CartItem } from "@/components/pos/PosTerminalComponent";

const PREFIX = "alayn_pos_draft_";
// Long enough for a shift; yesterday's forgotten order must not greet the morning cashier
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface PosDraft {
  cart: CartItem[];
  tableNo: string;
  savedAt: number;
}

/** The unfinished POS order saved on this device, or null when there is none (or it is too old). */
export function readPosDraft(key: string): PosDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const draft = JSON.parse(localStorage.getItem(PREFIX + key) || "null") as PosDraft | null;
    return draft && Array.isArray(draft.cart) && Date.now() - draft.savedAt < MAX_AGE_MS ? draft : null;
  } catch {
    return null;
  }
}

/** Saves the unfinished order; an empty one removes what was saved. */
export function writePosDraft(key: string, cart: CartItem[], tableNo: string): void {
  try {
    if (cart.length === 0) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify({ cart, tableNo, savedAt: Date.now() } satisfies PosDraft));
  } catch {
    /* storage full or blocked: the order still works, it just won't survive a refresh */
  }
}
