import "server-only";
import { cookies, headers } from "next/headers";
import { fmtLocal, isCurrency, type Cur, type CurrencyCode } from "./currency";
import { one } from "./db";
import { getSettings } from "./settings";

export const CURRENCY_COOKIE = "pr_cur";

/**
 * Which currency to show this visitor:
 *  1. their explicit choice (cookie set by the currency switcher), else
 *  2. Zambia detected from the CDN's geo header (Vercel / Cloudflare / custom proxy), else
 *  3. a Zambian browser locale (Accept-Language en-ZM, bem-ZM, ny-ZM…), else USD.
 */
export async function viewerCurrency(): Promise<Cur> {
  const rate = getSettings().zmwPerUsd;
  const chosen = (await cookies()).get(CURRENCY_COOKIE)?.value;
  if (isCurrency(chosen)) return { code: chosen, rate };
  const h = await headers();
  const country = (h.get("x-vercel-ip-country") || h.get("cf-ipcountry") || h.get("x-country-code") || "").toUpperCase();
  const lang = h.get("accept-language") || "";
  const code: CurrencyCode = country === "ZM" || /-ZM\b/i.test(lang) ? "ZMW" : "USD";
  return { code, rate };
}

export const rateCur = (code: CurrencyCode): Cur => ({ code, rate: getSettings().zmwPerUsd });

/** What the buyer was actually charged for an order (from the payment attempt), formatted. */
export function chargedLabel(orderId: string, fallbackUsdCents: number) {
  const p = one<{ amount_cents: number; currency: string }>(
    "SELECT amount_cents, currency FROM payments WHERE order_id = ? ORDER BY (status = 'succeeded') DESC, created_at DESC LIMIT 1", orderId);
  if (!p) return { label: fmtLocal(fallbackUsdCents, "USD"), code: "USD", local: false };
  const label = isCurrency(p.currency)
    ? fmtLocal(p.amount_cents, p.currency)
    : new Intl.NumberFormat("en-US", { style: "currency", currency: p.currency }).format(p.amount_cents / 100);
  return { label, code: p.currency, local: p.currency !== "USD" };
}
