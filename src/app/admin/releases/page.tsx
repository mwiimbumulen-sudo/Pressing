import { adminPage } from "@/lib/auth";
import Link from "next/link";
import AdminAction from "@/components/AdminAction";
import ReleaseStatus from "@/components/ReleaseStatus";
import { all } from "@/lib/db";
import { money, RELEASE_TYPE } from "@/lib/format";
import { artUrl } from "@/lib/media";

const FILTERS = [["", "All"], ["live", "Live"], ["pending", "In review"], ["featured", "Featured"], ["free", "Free"], ["draft", "Drafts & unpublished"], ["removed", "Removed / rejected"]] as const;

export default async function AdminReleases({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  await adminPage();
  const { filter = "", q = "" } = await searchParams;
  const where = ["1=1"]; const p: unknown[] = [];
  if (filter === "live") where.push("r.status = 'published' AND r.moderation = 'approved'");
  if (filter === "pending") where.push("r.moderation = 'pending'");
  if (filter === "featured") where.push("r.featured = 1");
  if (filter === "free") where.push("EXISTS (SELECT 1 FROM editions e WHERE e.release_id = r.id AND e.price_cents = 0)");
  if (filter === "draft") where.push("r.status != 'published'");
  if (filter === "removed") where.push("r.moderation IN ('removed','rejected')");
  if (q) { where.push("(r.title LIKE ? OR a.name LIKE ?)"); p.push(`%${q}%`, `%${q}%`); }
  const rows = all<any>(`SELECT r.*, a.name AS artist_name, a.slug AS artist_slug,
      (SELECT MIN(price_cents) FROM editions e WHERE e.release_id = r.id) lo,
      (SELECT COUNT(*) FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' WHERE oi.release_id = r.id) sales,
      (SELECT COUNT(*) FROM reports rp WHERE rp.release_id = r.id AND rp.status='open') reports
    FROM releases r JOIN artists a ON a.id = r.artist_id WHERE ${where.join(" AND ")} ORDER BY r.created_at DESC`, ...p);

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Catalogue</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Releases</h1></div><span className="small muted">{rows.length} shown</span></div>
      <div className="admin-toolbar">
        {FILTERS.map(([f, l]) => <Link key={f} href={`/admin/releases${f ? `?filter=${f}` : ""}`} className={`chip ${filter === f ? "on" : ""}`}>{l}</Link>)}
        <form><input name="q" defaultValue={q} placeholder="Search title or artist" aria-label="Search releases" />{filter && <input type="hidden" name="filter" value={filter} />}</form>
      </div>
      <div className="panel table-wrap">
        <table className="table">
          <thead><tr><th>Release</th><th>Status</th><th className="hide-s">Price</th><th className="hide-s">Sales</th><th></th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><div className="who"><img src={artUrl(r)} alt="" width={44} height={44} />
                <div style={{ minWidth: 0 }}><Link href={`/release/${r.slug}`} style={{ fontWeight: 500 }}>{r.title}</Link>
                  <div className="small muted">{r.artist_name} · {RELEASE_TYPE[r.type]} · {r.genre}</div></div></div></td>
              <td><ReleaseStatus status={r.status} moderation={r.moderation} />
                {r.featured ? <div><span className="tag" style={{ marginTop: 6 }}>Featured</span></div> : null}
                {r.reports > 0 && <div><span className="tag tag-signal" style={{ marginTop: 6 }}>{r.reports} report{r.reports > 1 ? "s" : ""}</span></div>}</td>
              <td className="num hide-s">{r.lo === 0 ? "Free" : r.lo != null ? money(r.lo) : "—"}</td>
              <td className="num hide-s">{r.sales}</td>
              <td><div className="actions">
                {r.moderation === "pending" && <AdminAction action="release.approve" id={r.id} label="Approve" tone="primary" done="Approved" />}
                {r.moderation === "approved" && <AdminAction action="release.feature" id={r.id} value={!r.featured} label={r.featured ? "Unfeature" : "Feature"} done={r.featured ? "Unfeatured" : "Featured"} />}
                {["removed", "rejected"].includes(r.moderation) ? <AdminAction action="release.restore" id={r.id} label="Restore" done="Restored" />
                  : <AdminAction action="release.remove" id={r.id} label="Remove" tone="link" prompt="Reason shown to the artist:" done="Removed from marketplace" />}
              </div></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
