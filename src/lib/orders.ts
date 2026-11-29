import "server-only";
import { all, one, run, tx } from "./db";
import { money } from "./format";
import { magicLink } from "./library";
import { receiptEmail, sendEmail } from "./email";
import { id, orderNumber, sha256, token } from "./util";
import type { Verified } from "./payments";
import { split } from "./settings";

export type CartLine = { releaseId: string; editionId?: string; trackId?: string; amountCents?: number };

type PricedLine = {
  releaseId: string; artistId: string; editionId: string | null; trackId: string | null;
  title: string; unitCents: number; format: string;
};

/** Re-price a cart on the server. Client prices are never trusted. */
export function priceCart(lines: CartLine[]): { lines: PricedLine[]; totalCents: number; errors: string[] } {
  const out: PricedLine[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const l of lines.slice(0, 50)) {
    const key = `${l.releaseId}:${l.editionId ?? ""}:${l.trackId ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const r = one<any>(`SELECT r.id, r.artist_id, r.title, r.track_price_cents, r.status, r.moderation, a.status AS artist_status
      FROM releases r JOIN artists a ON a.id = r.artist_id WHERE r.id = ?`, l.releaseId);
    if (!r || r.status !== "published" || r.moderation !== "approved" || r.artist_status !== "active") { errors.push("A release in your bag is no longer available."); continue; }
    if (l.trackId) {
      const t = one<any>("SELECT id, title, bonus FROM tracks WHERE id = ? AND release_id = ?", l.trackId, r.id);
      if (!t || t.bonus || !r.track_price_cents) { errors.push("That track can't be bought on its own."); continue; }
      out.push({ releaseId: r.id, artistId: r.artist_id, editionId: null, trackId: t.id, title: `${t.title} (from ${r.title})`, unitCents: r.track_price_cents, format: "mp3+wav" });
      continue;
    }
    const e = one<any>("SELECT * FROM editions WHERE id = ? AND release_id = ?", l.editionId, r.id);
    if (!e) { errors.push("Choose an edition."); continue; }
    if (e.limit_qty != null && e.sold_qty >= e.limit_qty) { errors.push(`${r.title} — ${e.name} has sold out.`); continue; }
    let unit = e.price_cents;
    if (e.pay_what_you_want && Number.isInteger(l.amountCents) && l.amountCents! >= e.price_cents) unit = Math.min(l.amountCents!, 100_000);
    out.push({ releaseId: r.id, artistId: r.artist_id, editionId: e.id, trackId: null, title: `${r.title} — ${e.name}`, unitCents: unit, format: JSON.parse(e.formats).join("+") });
  }
  return { lines: out, totalCents: out.reduce((s, l) => s + l.unitCents, 0), errors };
}

export function createPendingOrder(email: string, name: string | null, country: string | null, priced: PricedLine[], provider: string) {
  const accessKey = token(24);
  return tx(() => {
    let c = one<any>("SELECT id FROM customers WHERE email = ?", email);
    if (!c) {
      c = { id: id("c_") };
      run("INSERT INTO customers (id, email, name, country) VALUES (?,?,?,?)", c.id, email, name, country);
    }
    const oid = id("o_");
    const number = orderNumber();
    const total = priced.reduce((s, l) => s + l.unitCents, 0);
    run(
      `INSERT INTO orders (id, number, customer_id, email, status, currency, subtotal_cents, total_cents, provider, access_key_hash, country)
       VALUES (?,?,?,?, 'pending', 'USD', ?, ?, ?, ?, ?)`,
      oid, number, c.id, email, total, total, provider, sha256(accessKey), country,
    );
    for (const l of priced) {
      // Commission rate is locked in at the moment of sale (admins may change it later).
      const sp = split(l.unitCents);
      run(
        `INSERT INTO order_items (id, order_id, release_id, artist_id, edition_id, track_id, title, unit_cents, artist_cents, commission_bps, format)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        id("oi_"), oid, l.releaseId, l.artistId, l.editionId, l.trackId, l.title, l.unitCents, sp.artist, sp.bps, l.format,
      );
    }
    return { orderId: oid, number, accessKey, customerId: c.id as string, totalCents: total };
  });
}

export function recordPaymentAttempt(orderId: string, provider: string, ref: string, amount: number, currency: string) {
  run("INSERT OR IGNORE INTO payments (id, order_id, provider, provider_ref, status, amount_cents, currency) VALUES (?,?,?,?, 'initiated', ?, ?)",
    id("pay_"), orderId, provider, ref, amount, currency);
  run("UPDATE orders SET provider = ?, provider_ref = ? WHERE id = ?", provider, ref, orderId);
}

/**
 * Fulfil a verified payment. Idempotent: safe to call from both the webhook
 * and the return-page verify. Checks the amount against what was charged.
 */
export async function fulfil(provider: string, v: Verified): Promise<"paid" | "failed" | "ignored"> {
  const order = one<any>("SELECT * FROM orders WHERE id = ?", v.orderId);
  if (!order) return "ignored";
  if (order.status === "paid") return "paid";

  if (v.status === "failed") {
    run("UPDATE orders SET status = 'failed' WHERE id = ? AND status = 'pending'", order.id);
    run("UPDATE payments SET status = 'failed', raw = ? WHERE order_id = ? AND provider = ?", JSON.stringify(v.raw ?? null), order.id, provider);
    return "failed";
  }

  const attempt = one<any>("SELECT * FROM payments WHERE order_id = ? AND provider = ? ORDER BY created_at DESC LIMIT 1", order.id, provider);
  const expected = attempt ? { amount: attempt.amount_cents, currency: attempt.currency } : { amount: order.total_cents, currency: "USD" };
  if (v.amount < expected.amount || v.currency.toUpperCase() !== expected.currency.toUpperCase()) {
    console.error(`[payments] amount mismatch on ${order.number}: got ${v.amount} ${v.currency}, expected ${expected.amount} ${expected.currency}`);
    return "ignored";
  }

  const done = tx(() => {
    const changed = run("UPDATE orders SET status = 'paid', paid_at = datetime('now'), provider_ref = ? WHERE id = ? AND status = 'pending'", v.ref, order.id);
    if (Number(changed.changes) === 0) return false;
    run("UPDATE payments SET status = 'succeeded', provider_ref = ?, raw = ? WHERE id = ?", v.ref, JSON.stringify(v.raw ?? null).slice(0, 20000), attempt?.id ?? "");
    for (const it of all<any>("SELECT * FROM order_items WHERE order_id = ?", order.id)) {
      run("INSERT INTO entitlements (id, customer_id, order_id, release_id, edition_id, track_id) VALUES (?,?,?,?,?,?)",
        id("ent_"), order.customer_id, order.id, it.release_id, it.edition_id, it.track_id);
      if (it.edition_id) run("UPDATE editions SET sold_qty = sold_qty + 1 WHERE id = ?", it.edition_id);
      run("INSERT INTO events (type, artist_id, release_id, country) VALUES ('purchase', ?, ?, ?)", it.artist_id, it.release_id, order.country);
    }
    return true;
  });

  if (done) {
    const items = all<any>(
      `SELECT oi.title, oi.unit_cents, a.name AS artist, COALESCE(e.name, 'Single track') AS edition
       FROM order_items oi JOIN artists a ON a.id = oi.artist_id LEFT JOIN editions e ON e.id = oi.edition_id WHERE oi.order_id = ?`, order.id);
    await sendEmail(order.email, `Your music from Pressing — ${order.number}`, receiptEmail({
      number: order.number,
      total: money(order.total_cents),
      items: items.map((i) => ({ title: i.title, artist: i.artist, edition: i.edition, price: money(i.unit_cents) })),
      libraryUrl: magicLink(order.customer_id, 365),
    })).catch((e) => console.error("[email]", e));
  }
  return "paid";
}
