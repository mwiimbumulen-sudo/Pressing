import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { one } from "@/lib/db";
import { fulfil } from "@/lib/orders";

/**
 * DEVELOPMENT ONLY. Simulates the provider confirming a payment. Hard-disabled
 * when NODE_ENV=production (config.sandboxPayments is always false there), so a
 * production checkout can never be marked paid without a real provider.
 */
export async function POST(req: Request) {
  if (!config.sandboxPayments) return new Response("Not found", { status: 404 });
  const form = await req.formData();
  const orderId = String(form.get("order") || "");
  const outcome = form.get("outcome") === "decline" ? "failed" : "paid";
  const order = one<any>("SELECT * FROM orders WHERE id = ? AND provider = 'sandbox'", orderId);
  if (!order) return new Response("Unknown order", { status: 404 });
  const attempt = one<any>("SELECT provider_ref, amount_cents, currency FROM payments WHERE order_id = ? AND provider = 'sandbox'", orderId);
  await fulfil("sandbox", { ref: attempt?.provider_ref ?? `sbx_${orderId}`, orderId, status: outcome, amount: attempt?.amount_cents ?? order.total_cents, currency: attempt?.currency ?? "USD", raw: { sandbox: true } });
  if (outcome === "failed") return NextResponse.redirect(new URL("/checkout?declined=1", req.url), 303);
  return NextResponse.redirect(new URL(`/api/checkout/return?order=${orderId}&provider=sandbox`, req.url), 303);
}
