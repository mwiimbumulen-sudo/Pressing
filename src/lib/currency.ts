// Display currencies for fans. Catalogue prices are stored in USD cents; fans in
// Zambia see (and, where the payment provider supports it, pay) Zambian Kwacha.
// Pure functions: safe in server and client components.
import { money } from "./format";

export type CurrencyCode = "USD" | "ZMW";
export type Cur = { code: CurrencyCode; rate: number }; // rate = ZMW per 1 USD
export const CURRENCIES: CurrencyCode[] = ["USD", "ZMW"];

/** USD cents → local minor units. Kwacha is rounded to whole K so prices read cleanly (K225, not K224.73). */
export function toLocal(usdCents: number, cur: Cur) {
  if (cur.code === "USD") return usdCents;
  return Math.round((usdCents * cur.rate) / 100) * 100;
}

/** Local minor units → USD cents (rounded up so a "K250" tip is never worth less than K250). */
export function fromLocal(localMinor: number, cur: Cur) {
  if (cur.code === "USD") return localMinor;
  return Math.ceil((localMinor * 100) / cur.rate / 100);
}

export function fmtLocal(localMinor: number, code: CurrencyCode) {
  if (code === "USD") return money(localMinor);
  const k = localMinor / 100;
  return "K" + k.toLocaleString("en-US", { minimumFractionDigits: localMinor % 100 ? 2 : 0, maximumFractionDigits: 2 });
}

/** Format a USD-cents price for this viewer. */
export const display = (usdCents: number, cur: Cur) => fmtLocal(toLocal(usdCents, cur), cur.code);

/** Total of several USD prices in local currency, summed line by line exactly as they're displayed. */
export const localTotal = (usdCents: number[], cur: Cur) => usdCents.reduce((s, c) => s + toLocal(c, cur), 0);

export const isCurrency = (c: unknown): c is CurrencyCode => c === "USD" || c === "ZMW";
