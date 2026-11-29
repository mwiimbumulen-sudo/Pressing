import "server-only";
import { config } from "./config";
import { all, one } from "./db";
import { signPayload, verifySigned } from "./library";

export type Deliverable = {
  id: string; kind: string; format: string; label: string; bytes: number;
  storage_key: string; track_id: string | null; position: number | null; track_title: string | null;
};

/** Every file an entitlement unlocks, according to the purchased edition. */
export function filesForEntitlement(entitlementId: string): Deliverable[] {
  const e = one<any>(
    `SELECT e.*, ed.formats, ed.file_kinds, ed.include_bonus FROM entitlements e
     LEFT JOIN editions ed ON ed.id = e.edition_id WHERE e.id = ?`, entitlementId);
  if (!e) return [];
  const base = `SELECT f.id, f.kind, f.format, f.label, f.bytes, f.storage_key, f.track_id, t.position, t.title AS track_title
                FROM files f LEFT JOIN tracks t ON t.id = f.track_id WHERE f.release_id = ?`;
  if (e.track_id) {
    // Single-track purchase: that track in MP3 + WAV.
    return all<Deliverable>(`${base} AND f.track_id = ? AND f.kind = 'audio' AND f.format IN ('mp3','wav') ORDER BY f.format`, e.release_id, e.track_id);
  }
  const formats: string[] = JSON.parse(e.formats || '["mp3"]');
  const kinds: string[] = JSON.parse(e.file_kinds || '["audio"]');
  const rows = all<Deliverable & { bonus: number }>(
    `${base.replace("t.title AS track_title", "t.title AS track_title, COALESCE(t.bonus,0) AS bonus")} ORDER BY f.kind, t.position, f.format`, e.release_id);
  return rows.filter((f) => {
    if (!kinds.includes(f.kind)) return false;
    if ((f.kind === "audio" || f.kind === "instrumental") && !formats.includes(f.format)) return false;
    if (f.bonus && !e.include_bonus) return false;
    return true;
  });
}

type DlToken = { e: string; f: string; x: number };

/** Short-lived signed link. `f` is a file id or `zip:<format>`. */
export function downloadUrl(entitlementId: string, fileOrBundle: string) {
  const t = signPayload({ e: entitlementId, f: fileOrBundle, x: Date.now() + config.downloadTtlMin * 60_000 });
  return `/api/download?t=${encodeURIComponent(t)}`;
}

export const parseDownloadToken = (t: string | null) => verifySigned<DlToken>(t);

export function downloadCount(entitlementId: string, fileOrBundle: string) {
  const r = one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM downloads WHERE entitlement_id = ? AND (file_id = ? OR bundle = ?)", entitlementId, fileOrBundle, fileOrBundle);
  return r?.n ?? 0;
}
