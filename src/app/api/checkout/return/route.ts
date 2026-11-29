import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { one } from "@/lib/db";
import { grantLibraryCookie, verifyOrderKey } from "@/lib/library";
import { fulfil } from "@/lib/orders";
import { providers, type ProviderId } from "@/lib/payments";

/**
 * Buyers land here after the hosted payment page. We NEVER trust the redirect
 * itself: if the order is still pending we ask the provider to verify the
 * transaction server-side. Then the order's key cookie unlocks the library.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const orderId = url.searchParams.get("order") || "";
  const order = one<any>("SELECT id, status, provider, provider_ref FROM orders WHERE id = ?", orderId);
  if (!order) return NextResponse.redirect(new URL("/library", req.url));

  if (order.status === "pending") {
    const p = providers[order.provider as ProviderId];
    // Flutterwave returns ?transaction_id=, Paystack ?reference=
    const ref = url.searchParams.get("transaction_id") || url.searchParams.get("reference") || order.provider_ref;
    if (p?.verify && ref) {
      try {
        const v = await p.verify(ref);
        if (v && v.orderId === order.id) await fulfil(p.id, v);
      } catch (e) { console.error("[return verify]", e); }
    }
  }

  const jar = await cookies();
  const key = jar.get(`pr_ok_${orderId}`)?.value;
  const ok = key ? verifyOrderKey(orderId, key) : null;
  const fresh = one<any>("SELECT status, customer_id FROM orders WHERE id = ?", orderId);
  if (ok && fresh?.status === "paid") await grantLibraryCookie(fresh.customer_id);
  return NextResponse.redirect(new URL(`/checkout/success?order=${orderId}`, req.url));
}
