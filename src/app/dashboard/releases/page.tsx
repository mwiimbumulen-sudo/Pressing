import Link from "next/link";
import { Upload } from "@/components/icons";
import ReleaseStatus from "@/components/ReleaseStatus";
import { artistPage } from "@/lib/auth";
import { salesByRelease } from "@/lib/analytics";
import { all } from "@/lib/db";
import { money, RELEASE_TYPE } from "@/lib/format";
import { artUrl } from "@/lib/media";

export default async function Releases() {
  const { artist } = await artistPage();
  const rows = salesByRelease(artist.id);
  const prices = Object.fromEntries(all<any>("SELECT release_id, MIN(price_cents) lo, MAX(price_cents) hi FROM editions WHERE release_id IN (SELECT id FROM releases WHERE artist_id = ?) GROUP BY release_id", artist.id).map((p) => [p.release_id, p]));
  return (
    <>
      <div className="dash-head">
        <div><span className="eyebrow">Music</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Your releases</h1></div>
        <Link href="/dashboard/releases/new" className="btn btn-primary"><Upload size={18} /> New release</Link>
      </div>
      {rows.length === 0 ? (
        <div className="empty"><p className="display d-s">No releases yet.</p><Link className="btn btn-primary" href="/dashboard/releases/new">Upload your first release</Link></div>
      ) : (
        <div className="panel table-wrap">
          <table className="table">
            <thead><tr><th>Release</th><th>Status</th><th className="hide-s">Price</th><th>Sales</th><th className="hide-s">Earned</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><div className="row" style={{ gap: 14, flexWrap: "nowrap" }}><img src={artUrl(r)} alt="" width={48} height={48} style={{ borderRadius: 4 }} /><div><div style={{ fontWeight: 500 }}>{r.title}</div><div className="small muted">{RELEASE_TYPE[r.type]}</div></div></div></td>
                <td><ReleaseStatus status={r.status} moderation={r.moderation} /></td>
                <td className="hide-s num">{prices[r.id] ? (prices[r.id].hi === 0 ? "Free" : prices[r.id].lo === prices[r.id].hi ? money(prices[r.id].lo) : `${money(prices[r.id].lo)}–${money(prices[r.id].hi)}`) : "—"}</td>
                <td className="num">{r.n}</td>
                <td className="hide-s num">{money(r.rev)}</td>
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}><Link className="btn btn-ghost btn-xs" href={`/dashboard/releases/${r.id}`}>Edit</Link></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
