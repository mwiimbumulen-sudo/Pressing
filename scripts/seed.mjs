// Seeds the database with the sample catalogue, demo accounts and six months
// of synthetic sales history (provider = 'seed') so the dashboard has data.
// Safe to re-run: it rebuilds the database from scratch.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { artists, releases, trackId, releaseId, artistId } from "./catalog.mjs";
import { GENRES, genreSlug } from "../src/lib/format.ts";

const DATA = path.resolve(process.env.DATA_DIR || "./storage");
const FILES = path.join(DATA, "files");
const dbPath = path.join(DATA, "pressing.db");
for (const f of [dbPath, dbPath + "-wal", dbPath + "-shm"]) if (fs.existsSync(f)) fs.unlinkSync(f);
const db = new DatabaseSync(dbPath);
db.exec(fs.readFileSync(new URL("../src/lib/schema.sql", import.meta.url), "utf8"));

const uid = (p) => p + crypto.randomBytes(9).toString("base64url");
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const hashPw = (pw) => {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString("base64")}`;
};
const toSec = (s) => s.split(":").reduce((a, b) => a * 60 + Number(b), 0);
const size = (k) => { try { return fs.statSync(path.join(FILES, k)).size; } catch { return 0; } };
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (a) => a[Math.floor(rand() * a.length)];
const ins = (table, row) => {
  const k = Object.keys(row);
  db.prepare(`INSERT INTO ${table} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`).run(...Object.values(row));
};

db.exec("BEGIN");
const DEMO_PW = hashPw("pressing-demo");
for (const a of artists) {
  const userId = uid("u_");
  ins("users", { id: userId, email: `${a.slug}@pressing.demo`, name: a.name, password_hash: DEMO_PW, role: "artist" });
  ins("artists", {
    id: artistId(a.slug), user_id: userId, slug: a.slug, name: a.name, location: a.location, tagline: a.tagline, bio: a.bio,
    statement: a.statement, genres: JSON.stringify(a.genres), accent: a.accent, portrait: JSON.stringify(a.portrait),
    cover: JSON.stringify(a.portrait), socials: JSON.stringify(Object.fromEntries(Object.entries(a.socials).filter(([k]) => k !== "website"))), verified: a.verified,
    country: a.country, website: a.website ?? a.socials.website ?? null, featured: a.featured ?? 0, onboarded: 1, status: "active",
    verification: a.verified ? "verified" : a.verification ?? "none",
  });
}
ins("users", { id: "u_admin", email: "admin@pressing.demo", name: "Pressing Admin", password_hash: DEMO_PW, role: "admin" });

for (const r of releases) {
  const rid = releaseId(r.slug);
  ins("releases", {
    id: rid, artist_id: artistId(r.artist), slug: r.slug, title: r.title, type: r.type, genre: r.genre, description: r.description,
    credits: r.credits, release_date: r.date, artwork: JSON.stringify(r.art), status: "published", exclusive: r.exclusive || 0,
    featured: r.featured || 0, track_price_cents: (r.type === "single" && r.tracks.length === 1) || !r.trackPrice ? null : r.trackPrice,
    moderation: r.moderation ?? "approved", moderation_note: r.moderation === "pending" ? "Submitted by an unverified artist — awaiting review." : null,
  });
  r.tracks.forEach(([title, dur, bonus], i) => {
    const tid = trackId(r.slug, i);
    ins("tracks", { id: tid, release_id: rid, position: i + 1, title, duration_sec: toSec(dur), bonus: bonus ? 1 : 0, preview_key: `previews/${tid}.mp3` });
    for (const fmt of ["mp3", "wav", "flac"]) {
      const key = `masters/${tid}.${fmt}`;
      ins("files", { id: uid("f_"), release_id: rid, track_id: tid, kind: "audio", format: fmt, label: `${String(i + 1).padStart(2, "0")} ${title}`, storage_key: key, bytes: size(key) });
      const ik = `masters/${tid}_inst.${fmt}`;
      if (size(ik)) ins("files", { id: uid("f_"), release_id: rid, track_id: tid, kind: "instrumental", format: fmt, label: `${String(i + 1).padStart(2, "0")} ${title} (Instrumental)`, storage_key: ik, bytes: size(ik) });
    }
  });
  const extras = [["booklet", "pdf", "Digital booklet", "booklet.pdf"], ["artwork", "svg", "Exclusive artwork", "exclusive-artwork.svg"], ["video", "mp4", "Studio session film", "studio-session.mp4"]];
  for (const [kind, fmt, label, file] of extras) {
    const key = `extras/${rid}/${file}`;
    if (size(key)) ins("files", { id: uid("f_"), release_id: rid, track_id: null, kind, format: fmt, label, storage_key: key, bytes: size(key) });
  }
  r.editions.forEach((e, i) => {
    const single = r.type === "single" && e.price > 0;
    ins("editions", {
      id: `ed_${rid.slice(2)}_${e.code}`.slice(0, 48), release_id: rid, code: e.code, name: single ? "Digital Single" : e.name, price_cents: e.price,
      pay_what_you_want: e.pwyw ?? (single || e.code === "standard" ? 1 : 0),
      formats: JSON.stringify(single ? ["mp3", "wav"] : e.formats), file_kinds: JSON.stringify(e.kinds), include_bonus: single ? 1 : e.bonus,
      includes: JSON.stringify(single ? ["MP3 + lossless WAV", "Every version on the single", "Name your price"] : e.includes),
      limit_qty: e.limit ?? null, position: i,
    });
  });
}
db.prepare("UPDATE artists SET featured_release_id = (SELECT id FROM releases WHERE artist_id = artists.id ORDER BY featured DESC, release_date DESC LIMIT 1)").run();

// ── Synthetic sales history ────────────────────────────────────────
const countries = ["ZM", "ZM", "NG", "NG", "GH", "KE", "KE", "ZA", "UG", "GB", "GB", "US", "US", "DE", "CA", "FR"];
const first = ["Thandi", "Musonda", "Kwame", "Aisha", "Tunde", "Wanjiru", "Lerato", "Chipo", "James", "Sofia", "Ama", "Niko", "Zainab", "Femi", "Grace", "Leon", "Mira", "Juma", "Ngozi", "Ben"];
const customers = Array.from({ length: 180 }, (_, i) => {
  const name = `${pick(first)} ${String.fromCharCode(65 + (i % 26))}.`;
  return { id: uid("c_"), email: `listener${String(i + 1).padStart(3, "0")}@example.com`, name, country: pick(countries) };
});
customers.forEach((c) => ins("customers", c));
const fanUser = uid("u_");
ins("users", { id: fanUser, email: "fan@pressing.demo", name: "Demo Fan", password_hash: DEMO_PW, role: "fan" });
const fan = { id: uid("c_"), email: "fan@pressing.demo", name: "Demo Fan", country: "ZM", user_id: fanUser };
ins("customers", fan);

const eds = db.prepare("SELECT e.*, r.artist_id, r.release_date, r.featured, r.title FROM editions e JOIN releases r ON r.id = e.release_id WHERE r.moderation = 'approved'").all();
const now = Date.now();
const fee = 0.9;
const sold = {};
function order(cust, daysAgo, items) {
  const oid = uid("o_");
  const at = new Date(now - daysAgo * 864e5 - rand() * 864e5 * 0.9).toISOString().replace("T", " ").slice(0, 19);
  const total = items.reduce((s, e) => s + e.price, 0);
  ins("orders", { id: oid, number: "PR-" + crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6), customer_id: cust.id, email: cust.email, status: "paid", currency: "USD", subtotal_cents: total, total_cents: total, provider: "seed", provider_ref: "seed_" + oid, access_key_hash: sha(crypto.randomBytes(16).toString("hex")), country: cust.country, created_at: at, paid_at: at });
  for (const e of items) {
    ins("order_items", { id: uid("oi_"), order_id: oid, release_id: e.release_id, artist_id: e.artist_id, edition_id: e.id, track_id: null, title: `${e.title} — ${e.name}`, unit_cents: e.price, artist_cents: Math.round(e.price * fee), commission_bps: 1000, format: JSON.parse(e.formats).join("+") });
    ins("entitlements", { id: uid("ent_"), customer_id: cust.id, order_id: oid, release_id: e.release_id, edition_id: e.id, created_at: at });
    ins("events", { type: "purchase", artist_id: e.artist_id, release_id: e.release_id, country: cust.country, created_at: at });
    sold[e.id] = (sold[e.id] || 0) + 1;
  }
  return oid;
}
for (let d = 200; d >= 0; d--) {
  const day = new Date(now - d * 864e5).toISOString().slice(0, 10);
  const live = eds.filter((e) => e.release_date <= day && (e.limit_qty == null || (sold[e.id] || 0) < e.limit_qty * 0.8));
  if (!live.length) continue;
  const n = Math.floor(rand() * (4 + (200 - d) / 25));
  for (let i = 0; i < n; i++) {
    const weighted = live.flatMap((e) => Array((e.featured ? 3 : 1) * (e.code === "standard" ? 3 : e.code === "deluxe" ? 2 : 1)).fill(e));
    const e = pick(weighted);
    const price = e.pay_what_you_want && rand() < 0.3 ? e.price_cents + Math.round(rand() * 6) * 100 : e.price_cents;
    order(pick(customers), d, [{ ...e, price }]);
    const at = new Date(now - d * 864e5).toISOString().replace("T", " ").slice(0, 19);
    for (let v = 0; v < 18 + rand() * 16; v++) ins("events", { type: "view", artist_id: e.artist_id, release_id: e.release_id, country: pick(countries), created_at: at });
    for (let v = 0; v < 6 + rand() * 6; v++) ins("events", { type: "preview", artist_id: e.artist_id, release_id: e.release_id, country: pick(countries), created_at: at });
    for (let v = 0; v < 2 + rand() * 2; v++) ins("events", { type: "add_to_cart", artist_id: e.artist_id, release_id: e.release_id, country: pick(countries), created_at: at });
  }
}
// Demo fan owns three records (incl. one Exclusive) so the library is populated.
const byId = Object.fromEntries(eds.map((e) => [e.id, e]));
for (const [eid, d] of [["ed_hymnsforthehour_exclusive", 20], ["ed_nightmarket_deluxe", 12], ["ed_softmachinery_standard", 4]])
  if (byId[eid]) order(fan, d, [{ ...byId[eid], price: byId[eid].price_cents }]);
db.prepare("INSERT INTO follows (customer_id, artist_id) VALUES (?, ?), (?, ?)").run(fan.id, "a_thegenesis", fan.id, "a_kojonoir");
db.prepare("INSERT INTO wishlist (customer_id, release_id) VALUES (?, ?), (?, ?)").run(fan.id, releaseId("concrete-psalms"), fan.id, releaseId("gold-hour"));

for (const [eid, n] of Object.entries(sold)) db.prepare("UPDATE editions SET sold_qty = ? WHERE id = ?").run(n, eid);
// Downloads history
const ents = db.prepare("SELECT id FROM entitlements").all();
for (const e of ents) for (let i = 0; i < Math.floor(rand() * 3); i++) ins("downloads", { id: uid("dl_"), entitlement_id: e.id, bundle: "zip:mp3" });

// ── Marketplace configuration ──────────────────────────────────────
for (const [k, v] of [["commissionBps", "1000"], ["payoutHoldDays", "7"], ["minPayoutCents", "1000"], ["spotlightArtistId", "a_thegenesis"], ["reviewUnverified", "true"], ["zmwPerUsd", "25"]])
  ins("settings", { key: k, value: v });
GENRES.forEach((g, i) => ins("genres", { name: g, slug: genreSlug(g), active: 1, position: i }));

// Payout history: verified artists have withdrawn most of their older earnings.
const hold = 7;
for (const a of artists) {
  const aid = artistId(a.slug);
  const old = db.prepare(`SELECT COALESCE(SUM(oi.artist_cents),0) c FROM order_items oi JOIN orders o ON o.id = oi.order_id
    WHERE oi.artist_id = ? AND o.paid_at < datetime('now', '-${hold + 30} days')`).get(aid).c;
  if (old < 2000) continue;
  const method = ["ZM", "KE", "GH", "UG", "TZ"].includes(a.country) ? "mobile_money" : "bank";
  const dest = method === "mobile_money" ? "MTN MoMo •••• 4821" : "Bank account •••• 0193";
  const chunks = [0.45, 0.3];
  chunks.forEach((f, i) => ins("payouts", { id: uid("po_"), artist_id: aid, amount_cents: Math.round(old * f), method, destination: dest, status: "paid",
    reference: "SIM-" + crypto.randomBytes(3).toString("hex").toUpperCase(), created_at: new Date(now - (60 - i * 25) * 864e5).toISOString().replace("T", " ").slice(0, 19),
    processed_at: new Date(now - (58 - i * 25) * 864e5).toISOString().replace("T", " ").slice(0, 19) }));
  db.prepare("UPDATE artists SET payout_method = ?, payout_details = ? WHERE id = ?").run(method, JSON.stringify({ label: dest }), aid);
}
// One payout waiting for an administrator.
const kojo = db.prepare("SELECT COALESCE(SUM(oi.artist_cents),0) c FROM order_items oi WHERE oi.artist_id = 'a_kojonoir'").get().c;
ins("payouts", { id: uid("po_"), artist_id: "a_kojonoir", amount_cents: Math.round(kojo * 0.12), method: "mobile_money", destination: "MTN MoMo •••• 4821", status: "requested" });
ins("reports", { id: uid("rp_"), release_id: releaseId("the-block-instrumentals"), artist_id: "a_sableandrhyme", reason: "copyright", details: "I think track 3 samples a record without clearance.", email: "listener042@example.com" });
db.exec("COMMIT");

const c = (t) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
console.log(`seeded: ${c("artists")} artists, ${c("releases")} releases, ${c("tracks")} tracks, ${c("files")} files, ${c("orders")} orders`);
console.log("demo logins (password: pressing-demo): thegenesis@pressing.demo (artist), fan@pressing.demo (fan)");
