import "server-only";
import crypto from "node:crypto";
import { config } from "./config";
import { safeEqual } from "./util";

/**
 * Payment provider architecture.
 *
 * Each provider turns a pending order into a hosted payment page and turns a
 * signed webhook (or a server-side verify call) into a verified result.
 * Entitlements are ONLY created from a verified result — never from a client
 * redirect alone.
 *
 *   method        → provider (first configured wins)
 *   card          → stripe, paystack, flutterwave
 *   mobile_money  → flutterwave, paystack
 *   bank          → paystack, flutterwave
 *
 * Credentials: see .env.example (STRIPE_*, PAYSTACK_*, FLUTTERWAVE_*).
 */
export type Method = "card" | "mobile_money" | "bank";
export type ProviderId = "stripe" | "paystack" | "flutterwave" | "sandbox";

export type ChargeOrder = {
  id: string; number: string; email: string; totalCents: number; currency: "USD";
  /** What the buyer is actually charged: USD, or ZMW for Zambian fans where supported. Minor units. */
  chargeCurrency: "USD" | "ZMW"; chargeAmount: number;
  description: string; returnUrl: string; cancelUrl: string; method: Method;
};
export type Session = { redirectUrl: string; ref: string; amount: number; currency: string };
export type Verified = { ref: string; orderId: string; status: "paid" | "failed"; amount: number; currency: string; raw: unknown };

export interface Provider {
  id: ProviderId;
  label: string;
  /** Currencies this integration can charge in directly. */
  currencies: ("USD" | "ZMW")[];
  configured(): boolean;
  createSession(o: ChargeOrder): Promise<Session>;
  /** Verify a webhook request. Must check the provider signature. */
  webhook(req: Request, rawBody: string): Promise<Verified | null>;
  /** Optional: verify by reference when the buyer returns (webhook may lag). */
  verify?(ref: string): Promise<Verified | null>;
}

/* ───────────────────────────── Stripe ───────────────────────────── */
const stripe: Provider = {
  id: "stripe",
  label: "Card · Apple Pay · Google Pay",
  currencies: ["USD", "ZMW"],
  configured: () => !!config.stripe.secretKey,
  async createSession(o) {
    const body = new URLSearchParams({
      mode: "payment",
      customer_email: o.email,
      client_reference_id: o.id,
      success_url: o.returnUrl,
      cancel_url: o.cancelUrl,
      "metadata[order_id]": o.id,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": o.chargeCurrency.toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(o.chargeAmount),
      "line_items[0][price_data][product_data][name]": `Pressing order ${o.number}`,
      "line_items[0][price_data][product_data][description]": o.description.slice(0, 300),
    });
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.stripe.secretKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || "Stripe error");
    return { redirectUrl: j.url, ref: j.id, amount: o.chargeAmount, currency: o.chargeCurrency };
  },
  async webhook(req, raw) {
    const sig = req.headers.get("stripe-signature") || "";
    const parts = Object.fromEntries(sig.split(",").map((p) => p.split("=") as [string, string]));
    if (!config.stripe.webhookSecret || !parts.t || !parts.v1) return null;
    if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return null;
    const expected = crypto.createHmac("sha256", config.stripe.webhookSecret).update(`${parts.t}.${raw}`).digest("hex");
    if (!safeEqual(expected, parts.v1)) return null;
    const ev = JSON.parse(raw);
    const s = ev.data?.object;
    if (!s?.metadata?.order_id) return null;
    if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
      if (s.payment_status !== "paid") return null;
      return { ref: s.id, orderId: s.metadata.order_id, status: "paid", amount: s.amount_total, currency: String(s.currency).toUpperCase(), raw: ev };
    }
    if (ev.type === "checkout.session.async_payment_failed" || ev.type === "checkout.session.expired")
      return { ref: s.id, orderId: s.metadata.order_id, status: "failed", amount: s.amount_total, currency: String(s.currency).toUpperCase(), raw: ev };
    return null;
  },
};

/* ───────────────────────────── Paystack ─────────────────────────── */
const paystack: Provider = {
  id: "paystack",
  label: "Card · Bank · USSD · Mobile money",
  currencies: ["USD"], // charges in PAYSTACK_CURRENCY, converted from the USD price
  configured: () => !!config.paystack.secretKey,
  async createSession(o) {
    const currency = config.paystack.currency;
    const amount = Math.round((o.totalCents / 100) * config.paystack.usdRate * 100); // subunits
    const channels = o.method === "mobile_money" ? ["mobile_money"] : o.method === "bank" ? ["bank", "ussd", "bank_transfer"] : ["card"];
    const r = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.paystack.secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email: o.email, amount, currency, reference: `${o.id}_${Date.now()}`, callback_url: o.returnUrl, channels, metadata: { order_id: o.id } }),
    });
    const j = await r.json();
    if (!r.ok || !j.status) throw new Error(j?.message || "Paystack error");
    return { redirectUrl: j.data.authorization_url, ref: j.data.reference, amount, currency };
  },
  async webhook(req, raw) {
    const sig = req.headers.get("x-paystack-signature") || "";
    const expected = crypto.createHmac("sha512", config.paystack.secretKey).update(raw).digest("hex");
    if (!config.paystack.secretKey || !safeEqual(expected, sig)) return null;
    const ev = JSON.parse(raw);
    if (ev.event !== "charge.success") return null;
    // Re-verify server-side rather than trusting the payload.
    return this.verify!(ev.data.reference);
  },
  async verify(ref) {
    const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, {
      headers: { Authorization: `Bearer ${config.paystack.secretKey}` },
    });
    const j = await r.json();
    const d = j?.data;
    if (!r.ok || !d?.metadata?.order_id) return null;
    const status = d.status === "success" ? "paid" : d.status === "failed" || d.status === "abandoned" ? "failed" : null;
    if (!status) return null;
    return { ref, orderId: d.metadata.order_id, status, amount: d.amount, currency: d.currency, raw: d };
  },
};

/* ──────────────────────────── Flutterwave ───────────────────────── */
const FLW_OPTIONS: Record<Method, string> = {
  card: "card",
  mobile_money: "mobilemoneyzambia,mpesa,mobilemoneyghana,mobilemoneyuganda,mobilemoneyrwanda,mobilemoneyfranco,mobilemoneytanzania",
  bank: "account,banktransfer,ussd",
};
const flutterwave: Provider = {
  id: "flutterwave",
  label: "Mobile money · M-Pesa · MTN · Airtel · Card",
  currencies: ["USD", "ZMW"], // Zambian mobile money requires ZMW
  configured: () => !!config.flutterwave.secretKey,
  async createSession(o) {
    const tx_ref = `${o.id}_${Date.now()}`;
    const amount = o.chargeAmount / 100;
    const r = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.flutterwave.secretKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref, amount, currency: o.chargeCurrency, redirect_url: o.returnUrl, payment_options: FLW_OPTIONS[o.method],
        customer: { email: o.email }, meta: { order_id: o.id },
        customizations: { title: "Pressing", description: o.description.slice(0, 100) },
      }),
    });
    const j = await r.json();
    if (!r.ok || j.status !== "success") throw new Error(j?.message || "Flutterwave error");
    return { redirectUrl: j.data.link, ref: tx_ref, amount: o.chargeAmount, currency: o.chargeCurrency };
  },
  async webhook(req, raw) {
    const hash = req.headers.get("verif-hash") || "";
    if (!config.flutterwave.webhookHash || !safeEqual(hash, config.flutterwave.webhookHash)) return null;
    const ev = JSON.parse(raw);
    if (!ev?.data?.id) return null;
    return this.verify!(String(ev.data.id));
  },
  /** `ref` here is the Flutterwave transaction id (returned as ?transaction_id= on redirect). */
  async verify(txId) {
    const r = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(txId)}/verify`, {
      headers: { Authorization: `Bearer ${config.flutterwave.secretKey}` },
    });
    const j = await r.json();
    const d = j?.data;
    if (!r.ok || !d?.tx_ref) return null;
    const orderId = String(d.tx_ref).split("_").slice(0, -1).join("_");
    const status = d.status === "successful" ? "paid" : d.status === "failed" ? "failed" : null;
    if (!status) return null;
    return { ref: d.tx_ref, orderId, status, amount: Math.round(d.amount * 100), currency: d.currency, raw: d };
  },
};

/* ───────────────────── Sandbox (development only) ───────────────── */
const sandbox: Provider = {
  id: "sandbox",
  label: "Sandbox — no money moves",
  currencies: ["USD", "ZMW"],
  configured: () => config.sandboxPayments, // always false when NODE_ENV=production
  async createSession(o) {
    if (!config.sandboxPayments) throw new Error("Sandbox payments are disabled.");
    return { redirectUrl: `/checkout/sandbox?order=${o.id}&method=${o.method}`, ref: `sbx_${o.id}`, amount: o.chargeAmount, currency: o.chargeCurrency };
  },
  async webhook() { return null; },
};

export const providers: Record<ProviderId, Provider> = { stripe, paystack, flutterwave, sandbox };

const ROUTING: Record<Method, ProviderId[]> = {
  card: ["stripe", "paystack", "flutterwave"],
  mobile_money: ["flutterwave", "paystack"],
  bank: ["paystack", "flutterwave"],
};

/** First configured provider for the method, preferring one that can charge in the buyer's currency. */
export function providerFor(method: Method, currency: "USD" | "ZMW" = "USD"): Provider | null {
  const ready = ROUTING[method].map((id) => providers[id]).filter((p) => p.configured());
  const pick = ready.find((p) => p.currencies.includes(currency)) ?? ready[0];
  if (pick) return pick;
  return sandbox.configured() ? sandbox : null;
}

export function availableMethods(currency: "USD" | "ZMW" = "USD") {
  return (Object.keys(ROUTING) as Method[]).map((m) => {
    const p = providerFor(m, currency);
    return { method: m, provider: p?.id ?? null, sandbox: p?.id === "sandbox", local: !!p?.currencies.includes(currency) };
  });
}
