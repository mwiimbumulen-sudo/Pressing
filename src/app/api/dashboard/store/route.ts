import { currentArtist } from "@/lib/auth";
import { one, run } from "@/lib/db";
import { COUNTRIES } from "@/lib/countries";
import { genreNames } from "@/lib/settings";
import { put } from "@/lib/storage";
import { slugify } from "@/lib/util";

const IMAGE = new Set(["jpg", "jpeg", "png", "webp"]);
const RESERVED = new Set(["new", "admin", "dashboard", "api", "login", "signup", "onboarding", "artists", "discover"]);
const SOCIALS = ["instagram", "x", "youtube", "tiktok"] as const;

/** GET ?slug=… → is this storefront URL available? */
export async function GET(req: Request) {
  const ctx = await currentArtist();
  const slug = slugify(new URL(req.url).searchParams.get("slug") || "");
  const taken = !slug || RESERVED.has(slug) || !!one("SELECT 1 FROM artists WHERE slug = ? AND id != ?", slug, ctx?.artist.id ?? "");
  return Response.json({ slug, available: !taken });
}

/**
 * Save the artist's storefront profile. Used by onboarding and by the
 * storefront editor. Artists can only ever change their own record.
 */
export async function POST(req: Request) {
  const ctx = await currentArtist();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData();
  let d: any;
  try { d = JSON.parse(String(form.get("data"))); } catch { return Response.json({ error: "Invalid data" }, { status: 400 }); }
  const a = ctx.artist;
  const name = String(d.name ?? a.name).trim().slice(0, 80);
  if (!name) return Response.json({ error: "Name can't be empty." }, { status: 400 });
  const slug = slugify(String(d.slug ?? a.slug)) || a.slug;
  if (RESERVED.has(slug) || (slug !== a.slug && one("SELECT 1 FROM artists WHERE slug = ?", slug))) return Response.json({ error: "That store URL is taken." }, { status: 409 });
  const accent = /^#[0-9a-f]{6}$/i.test(d.accent) ? d.accent : a.accent;
  const socials: Record<string, string> = {};
  for (const k of SOCIALS) if (d.socials?.[k]) socials[k] = String(d.socials[k]).replace(/^@/, "").replace(/[^\w.\-/]/g, "").slice(0, 100);
  const website = d.website !== undefined ? String(d.website || "").replace(/^https?:\/\//, "").replace(/[^\w.\-/~%]/g, "").slice(0, 120) || null : a.website;
  const country = d.country !== undefined ? (COUNTRIES.some(([c]) => c === d.country) ? d.country : null) : a.country;
  const featured = d.featured_release_id !== undefined
    ? (d.featured_release_id && one("SELECT 1 FROM releases WHERE id = ? AND artist_id = ?", d.featured_release_id, a.id) ? d.featured_release_id : null)
    : a.featured_release_id;
  const genres = d.genres !== undefined ? JSON.stringify((d.genres || []).filter((g: string) => genreNames().includes(g)).slice(0, 3)) : a.genres;

  const images: Record<string, string> = { portrait: a.portrait, cover: a.cover };
  for (const k of ["portrait", "cover"] as const) {
    const f = form.get(k);
    if (!(f instanceof File) || !f.size) continue;
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    if (!IMAGE.has(ext) || f.size > 15e6) return Response.json({ error: "Images must be JPG, PNG or WebP under 15 MB." }, { status: 400 });
    const key = `art/${a.id}-${k}-${Date.now()}.${ext}`;
    await put(key, Buffer.from(await f.arrayBuffer()));
    images[k] = JSON.stringify({ ...JSON.parse(a[k] || "{}"), key, v: Date.now() });
  }

  // Payout destination: only a masked label is kept; full details belong with the payout provider.
  let payoutMethod = a.payout_method, payoutDetails = a.payout_details;
  if (d.payout?.method && ["bank", "mobile_money"].includes(d.payout.method) && d.payout.account) {
    const acct = String(d.payout.account).replace(/\D/g, "");
    if (acct.length < 6) return Response.json({ error: "Enter a full account or mobile number for payouts." }, { status: 400 });
    payoutMethod = d.payout.method;
    payoutDetails = JSON.stringify({ label: `${String(d.payout.provider || (d.payout.method === "bank" ? "Bank" : "Mobile money")).slice(0, 40)} •••• ${acct.slice(-4)}` });
  }
  const verification = d.requestVerification && a.verification === "none" ? "requested" : a.verification;

  run(`UPDATE artists SET name=?, slug=?, tagline=?, location=?, bio=?, statement=?, accent=?, socials=?, genres=?, featured_release_id=?, portrait=?, cover=?,
       country=?, website=?, payout_method=?, payout_details=?, verification=?, onboarded=CASE WHEN ? THEN 1 ELSE onboarded END WHERE id=?`,
    name, slug, String(d.tagline ?? a.tagline ?? "").slice(0, 120), String(d.location ?? a.location ?? "").slice(0, 80), String(d.bio ?? a.bio ?? "").slice(0, 4000),
    String(d.statement ?? a.statement ?? "").slice(0, 600), accent, JSON.stringify(Object.keys(socials).length || d.socials ? socials : JSON.parse(a.socials || "{}")),
    genres, featured, images.portrait, images.cover, country, website, payoutMethod, payoutDetails, verification, d.completeOnboarding ? 1 : 0, a.id);
  run("UPDATE users SET name = ? WHERE id = ?", name, ctx.user.id);
  return Response.json({ ok: true, slug });
}
