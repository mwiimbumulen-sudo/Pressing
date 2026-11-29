import { adminPage } from "@/lib/auth";
import Link from "next/link";
import AdminAction from "@/components/AdminAction";
import { Verified } from "@/components/icons";
import { flag } from "@/lib/countries";
import { all } from "@/lib/db";
import { date, money } from "@/lib/format";
import { portraitUrl } from "@/lib/media";

const FILTERS = [["", "All"], ["requested", "Verification requested"], ["verified", "Verified"], ["featured", "Featured"], ["suspended", "Suspended"], ["incomplete", "Onboarding incomplete"]] as const;

export default async function AdminArtists({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  await adminPage();
  const { filter = "", q = "" } = await searchParams;
  const where = ["1=1"]; const p: unknown[] = [];
  if (filter === "requested") where.push("a.verification = 'requested'");
  if (filter === "verified") where.push("a.verified = 1");
  if (filter === "featured") where.push("a.featured = 1");
  if (filter === "suspended") where.push("a.status = 'suspended'");
  if (filter === "incomplete") where.push("a.onboarded = 0");
  if (q) { where.push("(a.name LIKE ? OR u.email LIKE ?)"); p.push(`%${q}%`, `%${q}%`); }
  const rows = all<any>(`SELECT a.*, u.email,
      (SELECT COUNT(*) FROM releases r WHERE r.artist_id = a.id) releases,
      (SELECT COALESCE(SUM(oi.unit_cents),0) FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' WHERE oi.artist_id = a.id) gross
    FROM artists a LEFT JOIN users u ON u.id = a.user_id WHERE ${where.join(" AND ")} ORDER BY (a.verification = 'requested') DESC, gross DESC`, ...p);

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">People</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Artists</h1></div><span className="small muted">{rows.length} shown</span></div>
      <div className="admin-toolbar">
        {FILTERS.map(([f, l]) => <Link key={f} href={`/admin/artists${f ? `?filter=${f}` : ""}`} className={`chip ${filter === f ? "on" : ""}`}>{l}</Link>)}
        <form><input name="q" defaultValue={q} placeholder="Search name or email" aria-label="Search artists" />{filter && <input type="hidden" name="filter" value={filter} />}</form>
      </div>
      <div className="panel table-wrap">
        <table className="table">
          <thead><tr><th>Artist</th><th>Status</th><th className="hide-s">Releases</th><th className="hide-s">Gross sales</th><th className="hide-s">Joined</th><th></th></tr></thead>
          <tbody>{rows.map((a) => (
            <tr key={a.id}>
              <td><div className="who"><img src={portraitUrl(a)} alt="" width={40} height={50} />
                <div style={{ minWidth: 0 }}><Link href={`/artist/${a.slug}`} style={{ fontWeight: 500 }}>{a.name}</Link> {a.verified ? <span className="verified"><Verified size={13} /></span> : null}
                  <div className="small muted">{flag(a.country)} {a.email}</div></div></div></td>
              <td>
                <span className={`status ${a.status}`}>{a.status === "active" ? "Active" : "Suspended"}</span>
                {a.verification === "requested" && <div><span className="tag tag-signal" style={{ marginTop: 6 }}>Wants verification</span></div>}
                {a.featured ? <div><span className="tag" style={{ marginTop: 6 }}>Featured</span></div> : null}
                {!a.onboarded && <div className="small muted">Onboarding incomplete</div>}
              </td>
              <td className="num hide-s">{a.releases}</td>
              <td className="num hide-s">{money(a.gross)}</td>
              <td className="small muted hide-s">{date(a.created_at, { day: "numeric", month: "short", year: "numeric" })}</td>
              <td><div className="actions">
                {a.verified ? <AdminAction action="artist.unverify" id={a.id} label="Unverify" tone="link" done="Verification removed" />
                  : <AdminAction action="artist.verify" id={a.id} label="Verify" tone="primary" done="Artist verified" />}
                {a.verification === "requested" && !a.verified && <AdminAction action="artist.rejectVerification" id={a.id} label="Decline" tone="link" done="Request declined" />}
                <AdminAction action="artist.feature" id={a.id} value={!a.featured} label={a.featured ? "Unfeature" : "Feature"} done={a.featured ? "Removed from featured" : "Featured on the homepage"} />
                {a.status === "active" ? <AdminAction action="artist.suspend" id={a.id} label="Suspend" tone="link" confirm={`Suspend ${a.name}? Their store and releases disappear from the marketplace.`} done="Artist suspended" />
                  : <AdminAction action="artist.reactivate" id={a.id} label="Reactivate" done="Artist reactivated" />}
              </div></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
