import fs from "node:fs";
import { currentArtist } from "@/lib/auth";
import { one, run, tx } from "@/lib/db";
import { genreNames, getSettings } from "@/lib/settings";
import { exists, localPath, put } from "@/lib/storage";
import { hasFfmpeg, makePreview, probeDuration, transcode } from "@/lib/transcode";
import { id, slugify } from "@/lib/util";

const AUDIO = new Set(["mp3", "wav", "flac", "aiff", "aif", "m4a"]);
const IMAGE = new Set(["jpg", "jpeg", "png", "webp"]);
const EDITION_KINDS: Record<string, string[]> = {
  standard: ["audio"], deluxe: ["audio", "booklet", "extra"], exclusive: ["audio", "instrumental", "booklet", "artwork", "video", "extra"],
};
const ext = (f: File) => (f.name.split(".").pop() || "").toLowerCase();

/** Create a release from the upload wizard (multipart form). */
export async function POST(req: Request) {
  const ctx = await currentArtist();
  if (!ctx) return Response.json({ error: "Sign in as an artist." }, { status: 401 });
  const form = await req.formData();
  let d: any;
  try { d = JSON.parse(String(form.get("data"))); } catch { return Response.json({ error: "Invalid data" }, { status: 400 }); }

  const title = String(d.title || "").trim().slice(0, 120);
  if (!title) return Response.json({ error: "Give your release a title." }, { status: 400 });
  if (!["album", "ep", "single", "instrumental"].includes(d.type)) return Response.json({ error: "Choose a release type." }, { status: 400 });
  if (!genreNames().includes(d.genre)) return Response.json({ error: "Choose a genre." }, { status: 400 });
  const tracks: { title: string; bonus?: boolean }[] = Array.isArray(d.tracks) ? d.tracks.slice(0, 40) : [];
  if (!tracks.length || tracks.some((t) => !String(t.title || "").trim())) return Response.json({ error: "Every track needs a title." }, { status: 400 });
  const editions = (Array.isArray(d.editions) ? d.editions : []).filter((e: any) => e.enabled && EDITION_KINDS[e.code]);
  if (!editions.length) return Response.json({ error: "Turn on at least one edition." }, { status: 400 });
  if (ctx.artist.status !== "active") return Response.json({ error: "Your account is suspended. Contact support." }, { status: 403 });
  for (const e of editions) if (!(Number.isInteger(e.price_cents) && e.price_cents >= 0 && e.price_cents <= 100_000)) return Response.json({ error: "Prices must be between $0 and $1,000." }, { status: 400 });

  for (let i = 0; i < tracks.length; i++) {
    const f = form.get(`track_${i}`);
    if (!(f instanceof File) || !AUDIO.has(ext(f))) return Response.json({ error: `Upload an audio file (WAV, FLAC, MP3, AIFF) for “${tracks[i].title}”.` }, { status: 400 });
  }
  const art = form.get("artwork");
  if (art instanceof File && art.size && (!IMAGE.has(ext(art)) || art.size > 15e6)) return Response.json({ error: "Artwork must be a JPG, PNG or WebP under 15 MB." }, { status: 400 });

  const rid = id("r_");
  let slug = slugify(`${ctx.artist.slug} ${title}`) || rid;
  for (let i = 2; one("SELECT 1 FROM releases WHERE slug = ?", slug); i++) slug = `${slugify(`${ctx.artist.slug} ${title}`)}-${i}`;

  // ── Store files (before the DB transaction; orphaned files are harmless) ──
  const ff = await hasFfmpeg();
  let artwork: any = { style: d.art?.style || "sun", bg: d.art?.bg, fg: d.art?.fg, ink: d.art?.ink };
  if (art instanceof File && art.size) {
    const key = `art/${rid}.${ext(art)}`;
    await put(key, Buffer.from(await art.arrayBuffer()));
    artwork = { key };
  }
  const fileRows: any[] = [];
  const trackRows: any[] = [];
  for (let i = 0; i < tracks.length; i++) {
    const f = form.get(`track_${i}`) as File;
    const tid = id("t_");
    const srcKey = `masters/${tid}.src.${ext(f)}`;
    await put(srcKey, Buffer.from(await f.arrayBuffer()));
    const src = localPath(srcKey);
    const label = `${String(i + 1).padStart(2, "0")} ${tracks[i].title.trim()}`;
    let duration = 0, previewKey: string | null = null;
    if (ff) {
      duration = await probeDuration(src);
      for (const fmt of ["mp3", "wav", "flac"] as const) {
        const key = `masters/${tid}.${fmt}`;
        await transcode(src, localPath(key), fmt);
        fileRows.push({ track: tid, kind: "audio", format: fmt, label, key, bytes: fs.statSync(localPath(key)).size });
      }
      fs.unlinkSync(src);
    } else {
      fileRows.push({ track: tid, kind: "audio", format: ext(f), label, key: srcKey, bytes: f.size });
    }
    const pv = form.get(`preview_${i}`);
    if (pv instanceof File && pv.size && ext(pv) === "mp3") {
      previewKey = `previews/${tid}.mp3`;
      await put(previewKey, Buffer.from(await pv.arrayBuffer()));
    } else if (ff) {
      previewKey = `previews/${tid}.mp3`;
      await makePreview(localPath(`masters/${tid}.wav`), localPath(previewKey)).catch(() => (previewKey = null));
    }
    trackRows.push({ id: tid, position: i + 1, title: tracks[i].title.trim().slice(0, 120), bonus: tracks[i].bonus ? 1 : 0, duration, preview: previewKey && exists(previewKey) ? previewKey : null });
  }
  for (const [i, x] of form.getAll("extras").entries()) {
    if (!(x instanceof File) || !x.size || x.size > 500e6) continue;
    const key = `extras/${rid}/${i}-${slugify(x.name.replace(/\.[^.]+$/, ""))}.${ext(x)}`;
    await put(key, Buffer.from(await x.arrayBuffer()));
    fileRows.push({ track: null, kind: ext(x) === "pdf" ? "booklet" : "extra", format: ext(x), label: x.name.replace(/\.[^.]+$/, ""), key, bytes: x.size });
  }

  // New artists' releases are reviewed before they appear in the marketplace.
  const needsReview = getSettings().reviewUnverified && !ctx.artist.verified;
  tx(() => {
    run(`INSERT INTO releases (id, artist_id, slug, title, type, genre, description, credits, release_date, artwork, status, exclusive, track_price_cents, moderation)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      rid, ctx.artist.id, slug, title, d.type, d.genre, String(d.description || "").slice(0, 4000), String(d.credits || "").slice(0, 1000),
      /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : new Date().toISOString().slice(0, 10), JSON.stringify(artwork),
      d.status === "published" ? "published" : "draft", d.exclusive ? 1 : 0,
      Number.isInteger(d.trackPrice) && d.trackPrice > 0 && tracks.length > 1 ? d.trackPrice : null, needsReview ? "pending" : "approved");
    for (const t of trackRows) run("INSERT INTO tracks (id, release_id, position, title, duration_sec, bonus, preview_key) VALUES (?,?,?,?,?,?,?)", t.id, rid, t.position, t.title, t.duration, t.bonus, t.preview);
    for (const f of fileRows) run("INSERT INTO files (id, release_id, track_id, kind, format, label, storage_key, bytes) VALUES (?,?,?,?,?,?,?,?)", id("f_"), rid, f.track, f.kind, f.format, f.label, f.key, f.bytes);
    const audioFormats = [...new Set(fileRows.filter((f) => f.kind === "audio").map((f) => f.format))];
    editions.forEach((e: any, i: number) => {
      const formats = (Array.isArray(e.formats) ? e.formats : ["mp3"]).filter((x: string) => audioFormats.includes(x));
      run(`INSERT INTO editions (id, release_id, code, name, price_cents, pay_what_you_want, formats, includes, file_kinds, include_bonus, limit_qty, position)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        id("ed_"), rid, e.code, String(e.name || e.code).slice(0, 60), e.price_cents, e.pwyw ? 1 : 0, JSON.stringify(formats.length ? formats : audioFormats),
        JSON.stringify((Array.isArray(e.includes) ? e.includes : []).map((s: string) => String(s).slice(0, 80)).filter(Boolean).slice(0, 8)),
        JSON.stringify(EDITION_KINDS[e.code]), e.code === "standard" ? 0 : 1, Number.isInteger(e.limit) && e.limit > 0 ? e.limit : null, i);
    });
    if (!ctx.artist.featured_release_id) run("UPDATE artists SET featured_release_id = ? WHERE id = ?", rid, ctx.artist.id);
  });
  return Response.json({ ok: true, id: rid, slug, transcoded: ff, review: needsReview });
}
