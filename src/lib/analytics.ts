import "server-only";
import { all, one } from "./db";

const PAID = `JOIN orders o ON o.id = oi.order_id AND o.status = 'paid'`;

export function overview(artistId: string) {
  const tot = one<any>(`SELECT COALESCE(SUM(oi.artist_cents),0) rev, COALESCE(SUM(oi.unit_cents),0) gross, COUNT(*) sales, COUNT(DISTINCT o.customer_id) customers
    FROM order_items oi ${PAID} WHERE oi.artist_id = ?`, artistId);
  const month = (from: string, to: string) => one<any>(`SELECT COALESCE(SUM(oi.artist_cents),0) rev, COUNT(*) sales FROM order_items oi ${PAID}
    WHERE oi.artist_id = ? AND o.paid_at >= datetime('now', ?) AND o.paid_at < datetime('now', ?)`, artistId, from, to);
  const thisM = month("-30 days", "+1 day"), lastM = month("-60 days", "-30 days");
  const best = one<any>(`SELECT r.title, r.slug, COUNT(*) n, SUM(oi.artist_cents) rev FROM order_items oi ${PAID} JOIN releases r ON r.id = oi.release_id
    WHERE oi.artist_id = ? GROUP BY r.id ORDER BY n DESC LIMIT 1`, artistId);
  const recent = all<any>(`SELECT o.number, o.paid_at, o.country, oi.title, oi.unit_cents, oi.artist_cents, COALESCE(c.name, 'A fan') AS name
    FROM order_items oi ${PAID} JOIN customers c ON c.id = o.customer_id WHERE oi.artist_id = ? ORDER BY o.paid_at DESC LIMIT 8`, artistId);
  return { ...tot, thisM, lastM, best, recent };
}

/** Daily artist revenue for the last `days` days, zero-filled. */
export function revenueSeries(artistId: string, days = 30) {
  const rows = all<{ d: string; rev: number; n: number }>(`SELECT date(o.paid_at) d, SUM(oi.artist_cents) rev, COUNT(*) n FROM order_items oi ${PAID}
    WHERE oi.artist_id = ? AND o.paid_at >= date('now', ?) GROUP BY d`, artistId, `-${days - 1} days`);
  const map = new Map(rows.map((r) => [r.d, r]));
  const out: { d: string; rev: number; n: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    out.push(map.get(d) ?? { d, rev: 0, n: 0 });
  }
  return out;
}

export function weeklySeries(artistId: string, weeks = 26) {
  const days = revenueSeries(artistId, weeks * 7);
  const out: { d: string; rev: number; n: number }[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    out.push({ d: chunk[0].d, rev: chunk.reduce((s, x) => s + x.rev, 0), n: chunk.reduce((s, x) => s + x.n, 0) });
  }
  return out;
}

export function salesByRelease(artistId: string) {
  return all<any>(`SELECT r.id, r.title, r.slug, r.status, r.moderation, r.moderation_note, r.type, r.artwork, COUNT(oi.id) n, COALESCE(SUM(oi.artist_cents),0) rev,
      (SELECT COUNT(*) FROM events e WHERE e.release_id = r.id AND e.type = 'view') views,
      (SELECT COUNT(*) FROM events e WHERE e.release_id = r.id AND e.type = 'preview') previews
    FROM releases r LEFT JOIN order_items oi ON oi.release_id = r.id AND EXISTS (SELECT 1 FROM orders o WHERE o.id = oi.order_id AND o.status='paid')
    WHERE r.artist_id = ? GROUP BY r.id ORDER BY rev DESC`, artistId);
}

export function salesByEdition(artistId: string) {
  return all<any>(`SELECT COALESCE(ed.code, 'track') code, COUNT(*) n, SUM(oi.artist_cents) rev FROM order_items oi ${PAID}
    LEFT JOIN editions ed ON ed.id = oi.edition_id WHERE oi.artist_id = ? GROUP BY code ORDER BY rev DESC`, artistId);
}

export function funnel(artistId: string, days = 90) {
  const c = (t: string) => one<{ n: number }>(`SELECT COUNT(*) n FROM events WHERE artist_id = ? AND type = ? AND created_at >= datetime('now', ?)`, artistId, t, `-${days} days`)!.n;
  return { views: c("view"), previews: c("preview"), carts: c("add_to_cart"), purchases: c("purchase") };
}

export function countries(artistId: string) {
  return all<{ country: string; n: number; rev: number }>(`SELECT COALESCE(o.country, '??') country, COUNT(DISTINCT o.customer_id) n, SUM(oi.artist_cents) rev
    FROM order_items oi ${PAID} WHERE oi.artist_id = ? GROUP BY country ORDER BY n DESC LIMIT 8`, artistId);
}

export function downloadActivity(artistId: string, weeks = 12) {
  const rows = all<{ w: string; n: number }>(`SELECT strftime('%Y-%W', d.created_at) w, COUNT(*) n FROM downloads d JOIN entitlements e ON e.id = d.entitlement_id
    JOIN releases r ON r.id = e.release_id WHERE r.artist_id = ? AND d.created_at >= datetime('now', ?) GROUP BY w ORDER BY w`, artistId, `-${weeks * 7} days`);
  const total = one<{ n: number }>(`SELECT COUNT(*) n FROM downloads d JOIN entitlements e ON e.id = d.entitlement_id JOIN releases r ON r.id = e.release_id WHERE r.artist_id = ?`, artistId)!.n;
  return { rows, total };
}

export function repeatRate(artistId: string) {
  const r = one<any>(`SELECT COUNT(*) total, SUM(cnt > 1) repeat FROM (SELECT o.customer_id, COUNT(DISTINCT o.id) cnt FROM order_items oi ${PAID} WHERE oi.artist_id = ? GROUP BY o.customer_id)`, artistId);
  return r.total ? r.repeat / r.total : 0;
}
