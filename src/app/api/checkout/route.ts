import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { createPendingOrder, fulfil, priceCart, recordPaymentAttempt, type CartLine } from "@/lib/orders";
import { providerFor, type Method } from "@/lib/payments";
import { isEmail } from "@/lib/util";
import { isCurrency, localTotal } from "@/lib/currency";
import { rateCur } from "@/lib/currency-server";
import { run } from "@/lib/db";

/**
 * Guest checkout: email + cart + payment method → pending order → hosted
 * payment page. The order's library key is stored in an httpOnly cookie so
 * the buyer's browser can open their downloads on return.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });
  const email = String(body.email || "").trim().toLowerCase();
  if (!isEmail(email)) return Response.json({ error: "Enter a valid email so we can send your music." }, { status: 400 });
  const method: Method = ["card", "mobile_money", "bank"].includes(body.method) ? body.method : "card";
  const lines: CartLine[] = Array.isArray(body.lines) ? body.lines : [];
  const priced = priceCart(lines);
  if (priced.errors.length && !priced.lines.length) return Response.json({ error: priced.errors[0] }, { status: 400 });
  if (!priced.lines.length) return Response.json({ error: "Your bag is empty." }, { status: 400 });
  if (priced.errors.length) return Response.json({ error: priced.errors[0], reprice: true }, { status: 409 });

  const name = typeof body.name === "string" ? body.name.slice(0, 80) || null : null;
  const country = typeof body.country === "string" && /^[A-Z]{2}$/.test(body.country) ? body.country : null;

  // Free releases: nothing to charge, so no payment provider is involved.
  if (priced.totalCents === 0) {
    const order = createPendingOrder(email, name, country, priced.lines, "free");
    await fulfil("free", { ref: `free_${order.orderId}`, orderId: order.orderId, status: "paid", amount: 0, currency: "USD", raw: { free: true } });
    (await cookies()).set(`pr_ok_${order.orderId}`, order.accessKey, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/", maxAge: 60 * 60 * 24 * 7 });
    return Response.json({ redirectUrl: `/api/checkout/return?order=${order.orderId}&provider=free`, orderId: order.orderId });
  }

  // Zambian fans pay in Kwacha when the provider can charge ZMW. The amount is
  // recomputed here from USD prices and the admin-set rate — never taken from the client.
  const wanted = isCurrency(body.currency) ? body.currency : "USD";
  const provider = providerFor(method, wanted);
  if (!provider) return Response.json({ error: "Payments aren't configured yet. Add provider keys to .env (see .env.example)." }, { status: 503 });

  const order = createPendingOrder(email, name, country, priced.lines, provider.id);
  for (const l of priced.lines) run("INSERT INTO events (type, artist_id, release_id, country) VALUES ('checkout', ?, ?, ?)", l.artistId, l.releaseId, country);

  const base = config.appUrl;
  try {
    const session = await provider.createSession({
      id: order.orderId, number: order.number, email, totalCents: order.totalCents, currency: "USD", method,
      ...(() => {
        const chargeCurrency = provider.currencies.includes(wanted) ? wanted : "USD";
        return { chargeCurrency, chargeAmount: chargeCurrency === "USD" ? order.totalCents : localTotal(priced.lines.map((l) => l.unitCents), rateCur(chargeCurrency)) };
      })(),
      description: priced.lines.map((l) => l.title).join(", "),
      returnUrl: `${base}/api/checkout/return?order=${order.orderId}&provider=${provider.id}`,
      cancelUrl: `${base}/checkout?cancelled=1`,
    });
    recordPaymentAttempt(order.orderId, provider.id, session.ref, session.amount, session.currency);
    (await cookies()).set(`pr_ok_${order.orderId}`, order.accessKey, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/", maxAge: 60 * 60 * 24 * 7 });
    return Response.json({ redirectUrl: session.redirectUrl, orderId: order.orderId });
  } catch (e) {
    console.error("[checkout]", e);
    run("UPDATE orders SET status = 'failed' WHERE id = ?", order.orderId);
    return Response.json({ error: "We couldn't reach the payment provider. Please try again." }, { status: 502 });
  }
}
