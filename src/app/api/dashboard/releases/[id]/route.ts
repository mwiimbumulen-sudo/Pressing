import { currentArtist } from "@/lib/auth";
import { one, run, tx } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { put } from "@/lib/storage";

/** Update details, prices and publish state of a release the artist owns. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await currentArtist();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const r = one<any>("SELECT * FROM releases WHERE id = ? AND artist_id = ?", id, ctx.artist.id);
  if (!r) return Response.json({ error: "Not found" }, { status: 404 });
  if (ctx.artist.status !== "active") return Response.json({ error: "Your account is suspended." }, { status: 403 });
  if (r.moderation === "removed") return Response.json({ error: "This release was removed by moderation and can't be edited." }, { status: 403 });
  // Accept JSON, or multipart with a replacement artwork image.
  let b: any = {};
  if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
    const form = await req.formData();
    try { b = JSON.parse(String(form.get("data") || "{}")); } catch {}
    const art = form.get("artwork");
    if (art instanceof File && art.size) {
      const ext = (art.name.split(".").pop() || "").toLowerCase();
      if (!["jpg", "jpeg", "png", "webp"].includes(ext) || art.size > 15e6) return Response.json({ error: "Artwork must be JPG, PNG or WebP under 15 MB." }, { status: 400 });
      const key = `art/${id}-${Date.now()}.${ext}`;
      await put(key, Buffer.from(await art.arrayBuffer()));
      run("UPDATE releases SET artwork = ? WHERE id = ?", JSON.stringify({ key, v: Date.now() }), id);
    }
  } else b = await req.json().catch(() => ({}));
  // Publishing again after a rejection, or as an unverified artist, goes back to review.
  const publishing = b.status === "published" && r.status !== "published";
  const moderation = publishing && (r.moderation === "rejected" || (getSettings().reviewUnverified && !ctx.artist.verified)) ? "pending" : r.moderation;
  const title = b.title !== undefined ? String(b.title).trim().slice(0, 120) : r.title;
  if (!title) return Response.json({ error: "Title can't be empty." }, { status: 400 });
  tx(() => {
    run(`UPDATE releases SET title = ?, description = ?, credits = ?, release_date = ?, status = ?, exclusive = ?, track_price_cents = ?, moderation = ? WHERE id = ?`,
      title, b.description !== undefined ? String(b.description).slice(0, 4000) : r.description,
      b.credits !== undefined ? String(b.credits).slice(0, 1000) : r.credits,
      /^\d{4}-\d{2}-\d{2}$/.test(b.release_date) ? b.release_date : r.release_date,
      ["draft", "published", "unpublished"].includes(b.status) ? b.status : r.status,
      b.exclusive !== undefined ? (b.exclusive ? 1 : 0) : r.exclusive,
      b.track_price_cents === null ? null : Number.isInteger(b.track_price_cents) && b.track_price_cents > 0 ? b.track_price_cents : r.track_price_cents, moderation, id);
    for (const e of Array.isArray(b.editions) ? b.editions : []) {
      if (!Number.isInteger(e.price_cents) || e.price_cents < 0 || e.price_cents > 100_000) continue;
      run("UPDATE editions SET price_cents = ?, pay_what_you_want = ?, limit_qty = ? WHERE id = ? AND release_id = ?",
        e.price_cents, e.pwyw ? 1 : 0, Number.isInteger(e.limit_qty) && e.limit_qty > 0 ? e.limit_qty : null, e.id, id);
    }
  });
  return Response.json({ ok: true, moderation });
}

/** Delete a draft. Releases with sales can only be unpublished (buyers keep access). */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await currentArtist();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const r = one<any>("SELECT id FROM releases WHERE id = ? AND artist_id = ?", id, ctx.artist.id);
  if (!r) return Response.json({ error: "Not found" }, { status: 404 });
  if (one("SELECT 1 FROM order_items WHERE release_id = ?", id)) return Response.json({ error: "This release has sales, so it can't be deleted — unpublish it instead. Buyers keep their downloads." }, { status: 409 });
  run("DELETE FROM releases WHERE id = ?", id);
  return Response.json({ ok: true });
}
