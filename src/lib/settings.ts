import "server-only";
import { all, one, run } from "./db";
import { config } from "./config";
import { GENRES, genreSlug } from "./format";

/**
 * Marketplace settings, editable by administrators at /admin/settings.
 * Values live in the `settings` table; defaults come from env/config.
 */
export type Settings = {
  commissionBps: number;     // platform commission, basis points (1000 = 10%)
  payoutHoldDays: number;    // days before a sale's earnings become available
  minPayoutCents: number;    // smallest withdrawal an artist can request
  spotlightArtistId: string; // homepage "Artist in focus"
  heroReleaseId: string;     // homepage hero record (empty = best-selling featured)
  reviewUnverified: boolean; // releases from unverified artists need approval
  currencyLabel: string;     // e.g. "USD"
  zmwPerUsd: number;         // Kwacha per US dollar for Zambian fans (admin-maintained)
};

const DEFAULTS: Settings = {
  commissionBps: config.platformFeeBps,
  payoutHoldDays: 7,
  minPayoutCents: 1000,
  spotlightArtistId: "a_thegenesis",
  heroReleaseId: "",
  reviewUnverified: true,
  currencyLabel: "USD",
  zmwPerUsd: Number(process.env.ZMW_PER_USD || 25),
};

export function getSettings(): Settings {
  const rows = all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const s: any = { ...DEFAULTS };
  for (const r of rows) {
    if (!(r.key in DEFAULTS)) continue;
    const d = (DEFAULTS as any)[r.key];
    s[r.key] = typeof d === "number" ? Number(r.value) : typeof d === "boolean" ? r.value === "true" : r.value;
  }
  return s as Settings;
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  run("INSERT INTO settings (key, value, updated_at) VALUES (?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at", key, String(value));
}

/** Split a sale into artist earnings and platform commission. */
export function split(unitCents: number, bps = getSettings().commissionBps) {
  const platform = Math.round((unitCents * bps) / 10_000);
  return { artist: unitCents - platform, platform, bps };
}

export type Genre = { name: string; slug: string; active: number; position: number; releases?: number };

/** Marketplace categories (admin-managed). Falls back to the built-in list. */
export function listGenres(includeInactive = false): Genre[] {
  const rows = all<Genre>(`SELECT g.*, (SELECT COUNT(*) FROM releases r WHERE r.genre = g.name) AS releases FROM genres g ${includeInactive ? "" : "WHERE active = 1"} ORDER BY position, name`);
  if (rows.length) return rows;
  return GENRES.map((name, i) => ({ name, slug: genreSlug(name), active: 1, position: i }));
}
export const genreNames = () => listGenres().map((g) => g.name);
export const genreBySlug = (slug: string) => listGenres().find((g) => g.slug === slug);

export function audit(userId: string | null, action: string, target?: string, details?: unknown) {
  run("INSERT INTO audit_log (user_id, action, target, details) VALUES (?,?,?,?)", userId, action, target ?? null, details ? JSON.stringify(details) : null);
}

export const settingsUpdatedAt = () => one<{ t: string }>("SELECT MAX(updated_at) t FROM settings")?.t ?? null;
