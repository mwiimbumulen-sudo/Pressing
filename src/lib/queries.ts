import "server-only";
import { all, one } from "./db";

export type TrackLite = { id: string; title: string; position: number; duration_sec: number; bonus: number };
export type ReleaseCard = {
  id: string; slug: string; title: string; type: string; genre: string; release_date: string; exclusive: number;
  featured: number; artwork: string; artist_id: string; artist_name: string; artist_slug: string; accent: string;
  min_price: number; editions_count: number; tracks: TrackLite[]; sales?: number; limited_left?: number | null;
};

const CARD_SELECT = `
  SELECT r.id, r.slug, r.title, r.type, r.genre, r.release_date, r.exclusive, r.featured, r.artwork,
         a.id AS artist_id, a.name AS artist_name, a.slug AS artist_slug, a.accent,
         (SELECT MIN(price_cents) FROM editions e WHERE e.release_id = r.id) AS min_price,
         (SELECT COUNT(*) FROM editions e WHERE e.release_id = r.id) AS editions_count,
         (SELECT MIN(e.limit_qty - e.sold_qty) FROM editions e WHERE e.release_id = r.id AND e.limit_qty IS NOT NULL) AS limited_left,
         (SELECT json_group_array(json_object('id', t.id, 'title', t.title, 'position', t.position, 'duration_sec', t.duration_sec, 'bonus', t.bonus))
            FROM (SELECT * FROM tracks WHERE release_id = r.id AND bonus = 0 ORDER BY position) t) AS tracks_json,
         (SELECT COUNT(*) FROM order_items oi JOIN orders o2 ON o2.id = oi.order_id AND o2.status = 'paid'
            AND o2.paid_at > datetime('now','-90 days') WHERE oi.release_id = r.id) AS sales,
         (SELECT COALESCE(SUM(CASE type WHEN 'purchase' THEN 6 WHEN 'add_to_cart' THEN 3 WHEN 'preview' THEN 1 ELSE 0 END),0)
            FROM events ev WHERE ev.release_id = r.id AND ev.created_at > datetime('now','-14 days')) AS trend
  FROM releases r JOIN artists a ON a.id = r.artist_id`;

/** A release is visible in the marketplace only when all three hold. */
export const VISIBLE = "r.status = 'published' AND r.moderation = 'approved' AND a.status = 'active'";

const hydrate = (rows: any[]): ReleaseCard[] =>
  rows.map(({ tracks_json, ...r }) => ({ ...r, tracks: JSON.parse(tracks_json || "[]") }));

export type ListOpts = { free?: boolean; country?: string; genre?: string; q?: string; sort?: "new" | "best" | "price" | "trending"; type?: string; exclusive?: boolean; featured?: boolean; artistId?: string; limit?: number };

export function listReleases(o: ListOpts = {}): ReleaseCard[] {
  const where = [VISIBLE];
  const p: unknown[] = [];
  if (o.genre) { where.push("r.genre = ?"); p.push(o.genre); }
  if (o.type) { where.push("r.type = ?"); p.push(o.type); }
  if (o.exclusive) where.push("r.exclusive = 1");
  if (o.featured) where.push("r.featured = 1");
  if (o.artistId) { where.push("r.artist_id = ?"); p.push(o.artistId); }
  if (o.free) where.push("EXISTS (SELECT 1 FROM editions e WHERE e.release_id = r.id AND e.price_cents = 0)");
  if (o.country) { where.push("a.country = ?"); p.push(o.country); }
  if (o.q) {
    where.push("(r.title LIKE ? OR a.name LIKE ? OR r.genre LIKE ? OR EXISTS (SELECT 1 FROM tracks t WHERE t.release_id = r.id AND t.title LIKE ?))");
    const like = `%${o.q.replace(/[%_]/g, "")}%`;
    p.push(like, like, like, like);
  }
  const order = o.sort === "best" ? "sales DESC, release_date DESC" : o.sort === "price" ? "min_price ASC" : o.sort === "trending" ? "trend DESC, release_date DESC" : "release_date DESC";
  const sql = `SELECT * FROM (${CARD_SELECT} WHERE ${where.join(" AND ")}) ORDER BY ${order} LIMIT ?`;
  p.push(o.limit ?? 60);
  return hydrate(all(sql, ...p));
}

export function getRelease(slug: string) {
  const r = one<any>(`${CARD_SELECT} WHERE r.slug = ?`, slug);
  if (!r) return null;
  const [card] = hydrate([r]);
  const full = one<{ description: string | null; credits: string | null; status: string; track_price_cents: number | null; moderation: string }>("SELECT description, credits, status, track_price_cents, moderation FROM releases WHERE id = ?", r.id)!;
  const tracks = all<TrackLite & { preview_key: string | null }>("SELECT id, title, position, duration_sec, bonus, preview_key FROM tracks WHERE release_id = ? ORDER BY position", r.id);
  const editions = all<any>("SELECT * FROM editions WHERE release_id = ? ORDER BY position", r.id).map((e) => ({
    ...e, formats: JSON.parse(e.formats) as string[], includes: JSON.parse(e.includes) as string[], file_kinds: JSON.parse(e.file_kinds) as string[],
  }));
  const artist = one<ArtistRow>("SELECT * FROM artists WHERE id = ?", r.artist_id)!;
  const supporters = one<{ n: number }>("SELECT COUNT(DISTINCT o.customer_id) n FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' WHERE oi.release_id = ?", r.id)!.n;
  const visible = full.status === "published" && full.moderation === "approved" && artist.status === "active";
  return { ...card, ...full, allTracks: tracks, editions, artist, supporters, visible };
}
export type ReleaseFull = NonNullable<ReturnType<typeof getRelease>>;

export type ArtistRow = {
  id: string; user_id: string | null; slug: string; name: string; location: string | null; tagline: string | null; bio: string | null;
  statement: string | null; genres: string; accent: string; portrait: string; cover: string; socials: string; featured_release_id: string | null; verified: number;
  country: string | null; website: string | null; status: string; featured: number; verification: string; onboarded: number;
};

export function getArtist(slug: string) {
  const a = one<ArtistRow>("SELECT * FROM artists WHERE slug = ?", slug);
  if (!a) return null;
  const releases = listReleases({ artistId: a.id, limit: 100 });
  const supporters = one<{ n: number }>("SELECT COUNT(DISTINCT o.customer_id) n FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' WHERE oi.artist_id = ?", a.id)!.n;
  const followers = one<{ n: number }>("SELECT COUNT(*) n FROM follows WHERE artist_id = ?", a.id)!.n;
  return { ...a, genres: JSON.parse(a.genres) as string[], socials: JSON.parse(a.socials) as Record<string, string>, releases, supporters, followers };
}

export type ArtistListOpts = { featured?: boolean; genre?: string; country?: string; q?: string; sort?: "supporters" | "new" | "name" };

export function listArtists(limit = 20, o: ArtistListOpts = {}) {
  const where = ["a.status = 'active'", "a.onboarded = 1"];
  const p: unknown[] = [];
  if (o.featured) where.push("a.featured = 1");
  if (o.genre) { where.push("a.genres LIKE ?"); p.push(`%"${o.genre}"%`); }
  if (o.country) { where.push("a.country = ?"); p.push(o.country); }
  if (o.q) { where.push("(a.name LIKE ? OR a.location LIKE ?)"); p.push(`%${o.q}%`, `%${o.q}%`); }
  const order = o.sort === "new" ? "a.created_at DESC" : o.sort === "name" ? "a.name" : "a.featured DESC, a.verified DESC, supporters DESC";
  return all<any>(`SELECT a.*, (SELECT COUNT(*) FROM releases r WHERE r.artist_id = a.id AND ${VISIBLE}) AS release_count,
      (SELECT COUNT(DISTINCT o.customer_id) FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' WHERE oi.artist_id = a.id) AS supporters
    FROM artists a WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ?`, ...p, limit).map((a) => ({ ...a, genres: JSON.parse(a.genres) }));
}

export function genreCounts() {
  return all<{ genre: string; n: number }>(`SELECT r.genre, COUNT(*) n FROM releases r JOIN artists a ON a.id = r.artist_id WHERE ${VISIBLE} GROUP BY r.genre`);
}

/** Song-level search: matching tracks from visible releases. */
export function searchTracks(q: string, limit = 12) {
  const like = `%${q.replace(/[%_]/g, "")}%`;
  return all<any>(`SELECT t.id, t.title, t.position, t.duration_sec, r.id AS release_id, r.slug, r.title AS release_title, r.artwork, r.track_price_cents,
      a.name AS artist_name, a.slug AS artist_slug
    FROM tracks t JOIN releases r ON r.id = t.release_id JOIN artists a ON a.id = r.artist_id
    WHERE ${VISIBLE} AND t.bonus = 0 AND (t.title LIKE ? OR a.name LIKE ?) ORDER BY (t.title LIKE ?) DESC, r.release_date DESC LIMIT ?`, like, like, like, limit);
}

/** Distinct artist countries for discovery filters. */
export const artistCountries = () => all<{ country: string; n: number }>("SELECT country, COUNT(*) n FROM artists WHERE status='active' AND onboarded=1 AND country IS NOT NULL GROUP BY country ORDER BY n DESC");
