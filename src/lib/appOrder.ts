/** What the server sends with an order that came from Swiggy / Zomato */
export interface AppOrderInfo {
  id: string;
  app: "SWIGGY" | "ZOMATO";
  /** The order number the customer and the rider see */
  externalOrderId: string;
  otp: string | null;
  /** The restaurant's own rider delivers it, not the app's */
  selfDelivery: boolean;
  rider: { name: string | null; phone: string | null; status: string; return?: { otp?: string | number } | null } | null;
}

export const APP_META = {
  SWIGGY: { label: "Swiggy", badge: "bg-[#FC8019]/10 text-[#9A4A05] border-[#FC8019]/30", dot: "bg-[#FC8019]" },
  ZOMATO: { label: "Zomato", badge: "bg-[#E23744]/10 text-[#A81C28] border-[#E23744]/30", dot: "bg-[#E23744]" },
} as const;

/** "Zomato #4727": the last 4 digits are what riders and staff read out */
export const appOrderLabel = (info: Pick<AppOrderInfo, "app" | "externalOrderId">) =>
  `${APP_META[info.app].label} #${info.externalOrderId.slice(-4)}`;

const RIDER_STATUS: Record<string, string> = {
  "rider-assigned": "is on the way to you",
  "rider-arrived": "is here",
  pickedup: "has picked it up",
  delivered: "has delivered it",
};

/** "Ravi is here", or null until a rider is assigned */
export const riderText = (rider: AppOrderInfo["rider"]) =>
  rider ? `${rider.name || "Rider"} ${RIDER_STATUS[rider.status] ?? "is assigned"}` : null;
