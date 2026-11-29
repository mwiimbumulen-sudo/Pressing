import { one, run } from "@/lib/db";
import { id, isEmail } from "@/lib/util";

const REASONS = new Set(["copyright", "impersonation", "offensive", "broken", "other"]);

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (!REASONS.has(b.reason)) return Response.json({ error: "Choose a reason." }, { status: 400 });
  const r = one<any>("SELECT id, artist_id FROM releases WHERE id = ?", b.releaseId);
  if (!r) return Response.json({ error: "Unknown release" }, { status: 400 });
  const recent = one<{ n: number }>("SELECT COUNT(*) n FROM reports WHERE release_id = ? AND created_at > datetime('now','-1 hour')", r.id)!.n;
  if (recent > 20) return Response.json({ ok: true }); // simple flood guard
  run("INSERT INTO reports (id, release_id, artist_id, reason, details, email) VALUES (?,?,?,?,?,?)",
    id("rp_"), r.id, r.artist_id, b.reason, String(b.details || "").slice(0, 1000), isEmail(b.email) ? b.email : null);
  return Response.json({ ok: true });
}
