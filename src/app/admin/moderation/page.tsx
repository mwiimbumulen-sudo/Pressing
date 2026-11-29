import { adminPage } from "@/lib/auth";
import Link from "next/link";
import AdminAction from "@/components/AdminAction";
import PlayButton from "@/components/PlayButton";
import { all } from "@/lib/db";
import { date, RELEASE_TYPE } from "@/lib/format";
import { artUrl } from "@/lib/media";

export default async function Moderation() {
  await adminPage();
  const pending = all<any>(`SELECT r.*, a.name AS artist_name, a.slug AS artist_slug, a.verified, a.verification,
      (SELECT json_group_array(json_object('id', t.id, 'title', t.title)) FROM (SELECT id, title FROM tracks WHERE release_id = r.id ORDER BY position) t) AS tracks_json
    FROM releases r JOIN artists a ON a.id = r.artist_id WHERE r.moderation = 'pending' ORDER BY r.created_at`);
  const reports = all<any>(`SELECT rp.*, r.title, r.slug, r.moderation, a.name AS artist_name FROM reports rp LEFT JOIN releases r ON r.id = rp.release_id
    LEFT JOIN artists a ON a.id = rp.artist_id WHERE rp.status = 'open' ORDER BY rp.created_at DESC`);
  const REASON: Record<string, string> = { copyright: "Copyright", impersonation: "Impersonation", offensive: "Offensive content", broken: "Broken files", other: "Other" };

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Content moderation</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Review queue</h1></div></div>
      <p className="muted" style={{ marginTop: -16, marginBottom: 28, maxWidth: "70ch" }}>Releases from artists who aren't verified wait here before they appear in the marketplace. Listen to the previews, check the artwork and metadata, then approve or send back with a note.</p>

      <h2 className="display d-s" style={{ marginBottom: 14 }}>Releases awaiting review <span className="muted">({pending.length})</span></h2>
      {pending.length === 0 ? <div className="empty muted" style={{ padding: 40 }}>Nothing waiting. 🎧</div> : (
        <div className="stack" style={{ gap: 10 }}>
          {pending.map((r) => {
            const tracks = JSON.parse(r.tracks_json || "[]");
            return (
              <div key={r.id} className="queue-card">
                <div className="art"><img src={artUrl(r)} alt="" /></div>
                <div style={{ minWidth: 0 }}>
                  <div className="meta">{RELEASE_TYPE[r.type]} · {r.genre} · submitted {date(r.created_at, { day: "numeric", month: "short" })}</div>
                  <div className="display d-s" style={{ margin: "4px 0" }}>{r.title}</div>
                  <div className="small">by <Link className="link" href={`/artist/${r.artist_slug}`}>{r.artist_name}</Link> <span className="muted">· {r.verification === "requested" ? "verification requested" : "unverified"}</span></div>
                  <p className="small muted" style={{ margin: "8px 0 0" }}>{r.description}</p>
                  <div className="row" style={{ marginTop: 10, gap: 10 }}>
                    <PlayButton release={{ id: r.id, slug: r.slug, title: r.title, artist_name: r.artist_name, artist_slug: r.artist_slug, art: artUrl(r), tracks }} size="sm" />
                    <span className="small muted">{tracks.length} {tracks.length === 1 ? "track" : "tracks"} · </span><Link className="small link" href={`/release/${r.slug}`}>Open page preview</Link>
                  </div>
                </div>
                <div className="actions" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <AdminAction action="release.approve" id={r.id} label="Approve & publish" tone="primary" done="Approved — it's live" />
                  <AdminAction action="release.reject" id={r.id} label="Request changes" prompt="What should the artist change?" done="Sent back to the artist" />
                  <AdminAction action="artist.verify" id={r.artist_id} label="Verify artist" done="Artist verified" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <h2 className="display d-s" style={{ margin: "48px 0 14px" }}>Reports from fans <span className="muted">({reports.length})</span></h2>
      {reports.length === 0 ? <div className="empty muted" style={{ padding: 40 }}>No open reports.</div> : (
        <div className="panel table-wrap"><table className="table">
          <thead><tr><th>Release</th><th>Reason</th><th className="hide-s">Details</th><th className="hide-s">When</th><th></th></tr></thead>
          <tbody>{reports.map((rp) => (
            <tr key={rp.id}>
              <td><Link className="link" href={`/release/${rp.slug}`}>{rp.title}</Link><div className="small muted">{rp.artist_name}{rp.moderation === "removed" ? " · removed" : ""}</div></td>
              <td><span className="tag">{REASON[rp.reason] ?? rp.reason}</span></td>
              <td className="small muted hide-s" style={{ maxWidth: 320 }}>{rp.details || "—"}{rp.email ? <div>{rp.email}</div> : null}</td>
              <td className="small muted hide-s">{date(rp.created_at, { day: "numeric", month: "short" })}</td>
              <td><div className="actions">
                {rp.moderation !== "removed" && <AdminAction action="release.remove" id={rp.release_id} label="Remove release" prompt="Reason shown to the artist:" tone="signal" done="Release removed" />}
                <AdminAction action="report.resolve" id={rp.id} label="Resolve" done="Resolved" />
                <AdminAction action="report.dismiss" id={rp.id} label="Dismiss" tone="link" done="Dismissed" />
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
