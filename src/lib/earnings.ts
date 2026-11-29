import "server-only";
import { all, one } from "./db";
import { getSettings } from "./settings";

/**
 * Artist earnings ledger, derived from paid order items and payouts.
 *
 *   lifetime   = Σ artist share of paid sales (refunds excluded automatically)
 *   pending    = share of sales younger than the payout hold period
 *   requested  = payouts awaiting processing
 *   paidOut    = payouts completed
 *   available  = lifetime − pending − requested − paidOut
 */
export function balance(artistId: string) {
  const { payoutHoldDays, minPayoutCents } = getSettings();
  const hold = `-${payoutHoldDays} days`;
  const s = one<any>(`SELECT
      COALESCE(SUM(oi.artist_cents),0) AS lifetime,
      COALESCE(SUM(oi.unit_cents),0) AS gross,
      COALESCE(SUM(oi.unit_cents - oi.artist_cents),0) AS commission,
      COALESCE(SUM(CASE WHEN o.paid_at > datetime('now', ?) THEN oi.artist_cents ELSE 0 END),0) AS pending
    FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status = 'paid' WHERE oi.artist_id = ?`, hold, artistId);
  const p = one<any>(`SELECT COALESCE(SUM(CASE WHEN status='requested' THEN amount_cents END),0) requested,
      COALESCE(SUM(CASE WHEN status='paid' THEN amount_cents END),0) paid FROM payouts WHERE artist_id = ?`, artistId);
  const available = Math.max(0, s.lifetime - s.pending - p.requested - p.paid);
  const nextRelease = one<{ d: string }>(`SELECT datetime(MIN(o.paid_at), '+${payoutHoldDays} days') d FROM order_items oi JOIN orders o ON o.id = oi.order_id
    AND o.status='paid' WHERE oi.artist_id = ? AND o.paid_at > datetime('now', ?)`, artistId, hold)?.d ?? null;
  return { ...s, requested: p.requested, paidOut: p.paid, available, holdDays: payoutHoldDays, minPayout: minPayoutCents, nextRelease };
}

export function ledger(artistId: string, limit = 50) {
  const { payoutHoldDays } = getSettings();
  return all<any>(`SELECT o.number, o.paid_at, o.country, oi.title, oi.unit_cents, oi.artist_cents, oi.commission_bps,
      (oi.unit_cents - oi.artist_cents) AS platform_cents,
      CASE WHEN o.paid_at > datetime('now', ?) THEN 'pending' ELSE 'available' END AS state
    FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status = 'paid' WHERE oi.artist_id = ? ORDER BY o.paid_at DESC LIMIT ?`,
    `-${payoutHoldDays} days`, artistId, limit);
}

export const payouts = (artistId: string) => all<any>("SELECT * FROM payouts WHERE artist_id = ? ORDER BY created_at DESC", artistId);

/** Platform-wide totals for the admin overview. */
export function platformTotals() {
  return one<any>(`SELECT COALESCE(SUM(oi.unit_cents),0) gmv, COALESCE(SUM(oi.unit_cents - oi.artist_cents),0) commission,
      COALESCE(SUM(oi.artist_cents),0) artist, COUNT(DISTINCT o.id) orders, COUNT(DISTINCT o.customer_id) customers
    FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status = 'paid'`);
}
