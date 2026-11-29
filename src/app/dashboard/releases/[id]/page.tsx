import Link from "next/link";
import { notFound } from "next/navigation";
import ReleaseEditor from "@/components/ReleaseEditor";
import { artistPage } from "@/lib/auth";
import { all, one } from "@/lib/db";
import { artUrl } from "@/lib/media";

export default async function EditRelease({ params }: { params: Promise<{ id: string }> }) {
  const { artist } = await artistPage();
  const r = one<any>("SELECT * FROM releases WHERE id = ? AND artist_id = ?", (await params).id, artist.id);
  if (!r) notFound();
  const editions = all<any>("SELECT id, name, price_cents, pay_what_you_want, limit_qty, sold_qty FROM editions WHERE release_id = ? ORDER BY position", r.id);
  const tracks = all<any>("SELECT title, bonus, preview_key FROM tracks WHERE release_id = ? ORDER BY position", r.id);
  return (
    <>
      <div className="dash-head">
        <div><Link href="/dashboard/releases" className="small muted link">← Music</Link><h1 className="display d-l" style={{ margin: "8px 0 0" }}>{r.title}</h1></div>
        {r.status === "published" && <Link href={`/release/${r.slug}`} className="btn btn-ghost btn-sm">View live page ↗</Link>}
      </div>
      <div className="dash-grid" style={{ gridTemplateColumns: "1fr 280px", marginTop: 0, alignItems: "start" }}>
        <div className="stack" style={{ gap: 12 }}>
        {r.moderation === "pending" && <div className="notice">In review — our team checks releases from artists who aren't verified yet. It goes live automatically once approved.</div>}
        {r.moderation === "rejected" && <div className="notice warn"><strong>Changes needed:</strong> {r.moderation_note || "This release didn't pass review."} Update it and publish again to resubmit.</div>}
        {r.moderation === "removed" && <div className="notice warn"><strong>Removed by moderation:</strong> {r.moderation_note || "This release violated our content policy."} Buyers keep their downloads.</div>}
        <ReleaseEditor release={{ id: r.id, title: r.title, description: r.description ?? "", credits: r.credits ?? "", release_date: r.release_date, status: r.status, exclusive: !!r.exclusive, track_price_cents: r.track_price_cents }} editions={editions} sales={editions.reduce((s: number, e: any) => s + e.sold_qty, 0)} />
        </div>
        <aside className="panel">
          <div className="art"><img src={artUrl(r)} alt="" /></div>
          <div className="label" style={{ marginTop: 18 }}>Tracks</div>
          <ol className="small" style={{ paddingLeft: 18, color: "var(--ink-2)" }}>{tracks.map((t, i) => <li key={i}>{t.title}{t.bonus ? " · bonus" : ""}{!t.preview_key ? " · no preview" : ""}</li>)}</ol>
        </aside>
      </div>
    </>
  );
}
