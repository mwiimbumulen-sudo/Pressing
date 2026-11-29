import { adminPage } from "@/lib/auth";
import Link from "next/link";
import AdminAction from "@/components/AdminAction";
import FeaturedForm from "@/components/FeaturedForm";
import { all } from "@/lib/db";
import { artUrl, portraitUrl } from "@/lib/media";
import { VISIBLE } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export default async function Featured() {
  await adminPage();
  const s = getSettings();
  const releases = all<any>(`SELECT r.id, r.title, r.slug, r.featured, r.artwork, a.name AS artist FROM releases r JOIN artists a ON a.id = r.artist_id WHERE ${VISIBLE} ORDER BY r.featured DESC, r.release_date DESC`);
  const artists = all<any>("SELECT id, name, slug, featured, portrait FROM artists WHERE status = 'active' AND onboarded = 1 ORDER BY featured DESC, name");
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Curation</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Featured content</h1></div><Link href="/" className="btn btn-ghost btn-sm">Preview homepage ↗</Link></div>
      <FeaturedForm
        releases={releases.map((r) => ({ id: r.id, label: `${r.title} — ${r.artist}` }))}
        artists={artists.map((a) => ({ id: a.id, label: a.name }))}
        heroReleaseId={s.heroReleaseId} spotlightArtistId={s.spotlightArtistId}
      />
      <div className="dash-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="panel"><h2>Featured releases</h2><span className="small muted">“This week on the shelf” on the homepage</span>
          <div style={{ marginTop: 12 }}>{releases.map((r) => (
            <div key={r.id} className="row cat-row"><img src={artUrl(r)} alt="" width={40} height={40} style={{ borderRadius: 4 }} />
              <div style={{ flex: 1, minWidth: 0 }}><div className="small" style={{ fontWeight: 500 }}>{r.title}</div><div className="small muted">{r.artist}</div></div>
              <AdminAction action="release.feature" id={r.id} value={!r.featured} label={r.featured ? "★ Featured" : "Feature"} tone={r.featured ? "primary" : "ghost"} done="Updated" /></div>
          ))}</div></div>
        <div className="panel"><h2>Featured artists</h2><span className="small muted">“The artists” row on the homepage</span>
          <div style={{ marginTop: 12 }}>{artists.map((a) => (
            <div key={a.id} className="row cat-row"><img src={portraitUrl(a)} alt="" width={32} height={40} style={{ borderRadius: 4, objectFit: "cover" }} />
              <div style={{ flex: 1 }} className="small"><strong>{a.name}</strong></div>
              <AdminAction action="artist.feature" id={a.id} value={!a.featured} label={a.featured ? "★ Featured" : "Feature"} tone={a.featured ? "primary" : "ghost"} done="Updated" /></div>
          ))}</div></div>
      </div>
    </>
  );
}
