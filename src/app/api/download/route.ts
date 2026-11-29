import { config } from "@/lib/config";
import { one, run } from "@/lib/db";
import { downloadCount, filesForEntitlement, parseDownloadToken } from "@/lib/downloads";
import { libraryCustomer } from "@/lib/library";
import { localPath, MIME, rangeResponse } from "@/lib/storage";
import { id, sha256, slugify } from "@/lib/util";
import { zipStream } from "@/lib/zip";

/**
 * Download authorisation:
 *  1. signed, short-lived token (entitlement + file/bundle + expiry)
 *  2. the visitor's library identity must own that entitlement
 *  3. the order must be paid (refunds revoke access)
 *  4. per-file download limit
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const t = parseDownloadToken(url.searchParams.get("t"));
  if (!t) return msg("This download link has expired. Open your library to get a fresh one.", 410);

  const customer = await libraryCustomer();
  const ent = one<any>(
    `SELECT e.*, o.status, r.title, r.slug, a.name AS artist FROM entitlements e JOIN orders o ON o.id = e.order_id
     JOIN releases r ON r.id = e.release_id JOIN artists a ON a.id = r.artist_id WHERE e.id = ?`, t.e);
  if (!ent || !customer || ent.customer_id !== customer.id) return msg("You don't have access to this download.", 403);
  if (ent.status !== "paid") return msg("This order isn't paid or has been refunded.", 403);

  if (downloadCount(ent.id, t.f) >= config.downloadLimit)
    return msg(`Download limit reached for this file (${config.downloadLimit}). Contact support and we'll reset it.`, 429);

  const files = filesForEntitlement(ent.id);
  const ipHash = sha256((req.headers.get("x-forwarded-for") || "").split(",")[0] + config.secret).slice(0, 16);
  const base = `${ent.artist} - ${ent.title}`.replace(/[\\/:*?"<>|]/g, "");

  if (t.f.startsWith("zip:")) {
    const fmt = t.f.slice(4);
    const chosen = files.filter((f) => f.kind === "audio" || f.kind === "instrumental" ? f.format === fmt : true);
    if (!chosen.length) return msg("Nothing to download in that format.", 404);
    run("INSERT INTO downloads (id, entitlement_id, bundle, ip_hash) VALUES (?,?,?,?)", id("dl_"), ent.id, t.f, ipHash);
    const entries = chosen.map((f) => ({
      name: `${base}/${f.kind === "instrumental" ? "Instrumentals/" : f.kind === "audio" ? "" : "Extras/"}${f.label.replace(/[\\/:*?"<>|]/g, "")}.${f.format}`,
      path: localPath(f.storage_key),
    }));
    return new Response(zipStream(entries), {
      headers: {
        "Content-Type": MIME.zip, "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${slugify(base)}-${fmt}.zip"; filename*=UTF-8''${encodeURIComponent(base)}%20(${fmt.toUpperCase()}).zip`,
      },
    });
  }

  const f = files.find((x) => x.id === t.f);
  if (!f) return msg("That file isn't part of your edition.", 403);
  if (!req.headers.get("range") || req.headers.get("range")?.startsWith("bytes=0-"))
    run("INSERT INTO downloads (id, entitlement_id, file_id, ip_hash) VALUES (?,?,?,?)", id("dl_"), ent.id, f.id, ipHash);
  const name = `${f.label}.${f.format}`.replace(/[\\/:*?"<>|]/g, "");
  return rangeResponse(f.storage_key, req, {
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="${slugify(f.label)}.${f.format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
  });
}

const msg = (m: string, status: number) =>
  new Response(`<!doctype html><meta name=viewport content="width=device-width"><body style="background:#0c0b0a;color:#f3eee6;font:16px/1.6 system-ui;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center"><div><p>${m}</p><a href="/library" style="color:#ff5b2e">Go to my library →</a></div>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
