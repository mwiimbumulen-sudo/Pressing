import { requireAdmin } from "@/lib/auth";
import { one, run, tx } from "@/lib/db";
import { audit, setSetting } from "@/lib/settings";
import { slugify } from "@/lib/util";

/**
 * Every administrator action goes through here: role-checked, validated and
 * written to the audit log.
 */
type Body = { action: string; id?: string; note?: string; value?: unknown; reference?: string; name?: string };

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return Response.json({ error: "Administrators only." }, { status: 403 });
  const b: Body = await req.json().catch(() => ({ action: "" }));
  const ok = (extra: object = {}) => { audit(admin.id, b.action, b.id, { note: b.note, value: b.value, reference: b.reference }); return Response.json({ ok: true, ...extra }); };
  const bad = (m: string, s = 400) => Response.json({ error: m }, { status: s });
  const artist = () => one<any>("SELECT * FROM artists WHERE id = ?", b.id);
  const release = () => one<any>("SELECT * FROM releases WHERE id = ?", b.id);

  switch (b.action) {
    /* ── Artists ── */
    case "artist.verify": if (!artist()) return bad("Unknown artist");
      run("UPDATE artists SET verified = 1, verification = 'verified' WHERE id = ?", b.id);
      // Verified artists' pending releases go live.
      run("UPDATE releases SET moderation = 'approved' WHERE artist_id = ? AND moderation = 'pending'", b.id);
      return ok();
    case "artist.unverify": run("UPDATE artists SET verified = 0, verification = 'none' WHERE id = ?", b.id); return ok();
    case "artist.rejectVerification": run("UPDATE artists SET verification = 'rejected' WHERE id = ?", b.id); return ok();
    case "artist.feature": run("UPDATE artists SET featured = ? WHERE id = ?", b.value ? 1 : 0, b.id); return ok();
    case "artist.suspend": run("UPDATE artists SET status = 'suspended' WHERE id = ?", b.id); return ok();
    case "artist.reactivate": run("UPDATE artists SET status = 'active' WHERE id = ?", b.id); return ok();

    /* ── Releases & moderation ── */
    case "release.approve": if (!release()) return bad("Unknown release");
      run("UPDATE releases SET moderation = 'approved', moderation_note = NULL WHERE id = ?", b.id); return ok();
    case "release.reject": if (!b.note) return bad("Tell the artist what to change.");
      run("UPDATE releases SET moderation = 'rejected', moderation_note = ?, status = 'draft' WHERE id = ?", String(b.note).slice(0, 500), b.id); return ok();
    case "release.remove":
      run("UPDATE releases SET moderation = 'removed', moderation_note = ? WHERE id = ?", String(b.note || "Removed for violating the content policy.").slice(0, 500), b.id); return ok();
    case "release.restore": run("UPDATE releases SET moderation = 'approved', moderation_note = NULL WHERE id = ?", b.id); return ok();
    case "release.feature": run("UPDATE releases SET featured = ? WHERE id = ?", b.value ? 1 : 0, b.id); return ok();
    case "report.resolve": run("UPDATE reports SET status = 'resolved' WHERE id = ?", b.id); return ok();
    case "report.dismiss": run("UPDATE reports SET status = 'dismissed' WHERE id = ?", b.id); return ok();

    /* ── Transactions ── */
    case "order.refund": {
      const o = one<any>("SELECT * FROM orders WHERE id = ?", b.id);
      if (!o || o.status !== "paid") return bad("Only paid orders can be refunded.");
      // Marks the order refunded: downloads stop working and the sale leaves the artist's earnings.
      // SIMULATED: the money itself must be returned through the payment provider's dashboard/API.
      tx(() => {
        run("UPDATE orders SET status = 'refunded' WHERE id = ?", o.id);
        run("UPDATE editions SET sold_qty = MAX(0, sold_qty - 1) WHERE id IN (SELECT edition_id FROM order_items WHERE order_id = ? AND edition_id IS NOT NULL)", o.id);
      });
      return ok();
    }

    /* ── Payouts ── */
    case "payout.paid": {
      const p = one<any>("SELECT * FROM payouts WHERE id = ? AND status = 'requested'", b.id);
      if (!p) return bad("That payout isn't waiting.");
      run("UPDATE payouts SET status = 'paid', reference = ?, processed_at = datetime('now') WHERE id = ?", String(b.reference || `SIM-${Date.now().toString(36).toUpperCase()}`).slice(0, 60), b.id);
      return ok();
    }
    case "payout.reject": run("UPDATE payouts SET status = 'rejected', reference = ?, processed_at = datetime('now') WHERE id = ? AND status = 'requested'", String(b.note || "Rejected").slice(0, 120), b.id); return ok();

    /* ── Settings & featured content ── */
    case "settings.save": {
      const v = (b.value ?? {}) as Record<string, unknown>;
      const bps = Number(v.commissionBps);
      if (!Number.isInteger(bps) || bps < 0 || bps > 5000) return bad("Commission must be between 0% and 50%.");
      const hold = Number(v.payoutHoldDays), min = Number(v.minPayoutCents);
      if (!Number.isInteger(hold) || hold < 0 || hold > 90) return bad("Holding period must be 0–90 days.");
      if (!Number.isInteger(min) || min < 0) return bad("Minimum payout must be positive.");
      setSetting("commissionBps", bps); setSetting("payoutHoldDays", hold); setSetting("minPayoutCents", min);
      setSetting("reviewUnverified", !!v.reviewUnverified);
      if (v.zmwPerUsd !== undefined) {
        const rate = Number(v.zmwPerUsd);
        if (!(rate >= 1 && rate <= 1000)) return bad("Enter a Kwacha rate between 1 and 1000 per dollar.");
        setSetting("zmwPerUsd", Math.round(rate * 100) / 100);
      }
      return ok();
    }
    case "featured.save": {
      const v = (b.value ?? {}) as Record<string, string>;
      if (v.spotlightArtistId !== undefined) setSetting("spotlightArtistId", String(v.spotlightArtistId));
      if (v.heroReleaseId !== undefined) setSetting("heroReleaseId", String(v.heroReleaseId));
      return ok();
    }

    /* ── Categories ── */
    case "genre.add": {
      const name = String(b.name || "").trim().slice(0, 40);
      if (!name) return bad("Name the category.");
      const slug = slugify(name.replace(/&/g, "n"));
      if (one("SELECT 1 FROM genres WHERE name = ? OR slug = ?", name, slug)) return bad("That category exists.");
      run("INSERT INTO genres (name, slug, position) VALUES (?,?, (SELECT COALESCE(MAX(position),0)+1 FROM genres))", name, slug);
      return ok();
    }
    case "genre.toggle": run("UPDATE genres SET active = 1 - active WHERE name = ?", b.id); return ok();
    case "genre.move": {
      const g = one<any>("SELECT * FROM genres WHERE name = ?", b.id);
      const dir = b.value === "up" ? "<" : ">";
      const other = one<any>(`SELECT * FROM genres WHERE position ${dir} ? ORDER BY position ${dir === "<" ? "DESC" : "ASC"} LIMIT 1`, g?.position);
      if (g && other) tx(() => { run("UPDATE genres SET position = ? WHERE name = ?", other.position, g.name); run("UPDATE genres SET position = ? WHERE name = ?", g.position, other.name); });
      return ok();
    }
    case "genre.delete":
      if (one("SELECT 1 FROM releases WHERE genre = ?", b.id)) return bad("Releases use this category — hide it instead.");
      run("DELETE FROM genres WHERE name = ?", b.id); return ok();

    default: return bad("Unknown action");
  }
}

export const dynamic = "force-dynamic";
