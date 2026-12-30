const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** "Milk" and "Amul Full Cream Milk" are the same product; "Rice" and "Licorice" are not. */
export function sameProduct(a: string, b: string): boolean {
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  return short.length > 0 && short.every((w) => long.includes(w));
}

/** Prices are only comparable per the same unit: ₹60 a litre says nothing about ₹2 a mL. */
export const sameUnit = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function deliveryTime(hours: number): string {
  if (hours < 24) return `Delivers in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.ceil(hours / 24);
  return `Delivers in ${days} ${days === 1 ? "day" : "days"}`;
}
