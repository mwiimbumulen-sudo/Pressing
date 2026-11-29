import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BundleButtons, FileList } from "@/components/Downloads";
import PlayButton from "@/components/PlayButton";
import TrackRow from "@/components/TrackRow";
import { all } from "@/lib/db";
import { config } from "@/lib/config";
import { date } from "@/lib/format";
import { libraryCustomer, ownsTrack } from "@/lib/library";
import { artUrl } from "@/lib/media";
import { getRelease } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your music", robots: { index: false } };

export default async function OwnedRelease({ params }: { params: Promise<{ slug: string }> }) {
  const customer = await libraryCustomer();
  if (!customer) redirect("/library");
  const r = getRelease((await params).slug);
  if (!r) notFound();
  const ents = all<any>(
    `SELECT e.id, e.track_id, COALESCE(ed.name, 'Single track') AS edition, o.paid_at, o.number FROM entitlements e
     JOIN orders o ON o.id = e.order_id AND o.status = 'paid' LEFT JOIN editions ed ON ed.id = e.edition_id
     WHERE e.customer_id = ? AND e.release_id = ? ORDER BY ed.position DESC, o.paid_at DESC`, customer.id, r.id);
  if (!ents.length) redirect(`/release/${r.slug}`);
  const art = artUrl(r);
  const ownedTracks = r.allTracks.filter((t) => ownsTrack(customer.id, t.id));
  const pr = { id: r.id, slug: r.slug, title: r.title, artist_name: r.artist_name, artist_slug: r.artist_slug, art, tracks: ownedTracks };
  const main = ents.find((e) => !e.track_id) ?? ents[0];

  return (
    <div className="wrap rel" style={{ paddingBottom: 120 }}>
      <div className="rel-art">
        <div className="art"><img src={art} alt={`${r.title} cover art`} /></div>
        <div className="row" style={{ marginTop: 20 }}><PlayButton release={pr} label full /><span className="small muted">Full-length, streamed from your library</span></div>
      </div>
      <div>
        <Link href="/library" className="small muted link">← Library</Link>
        <div className="meta" style={{ marginTop: 24 }}>{r.artist_name}</div>
        <h1 className="display d-l">{r.title}</h1>
        <div className="rel-meta">{ents.map((e) => <span key={e.id}>{e.edition} · bought {date(e.paid_at)} · {e.number}</span>)}</div>

        <section style={{ marginTop: 36 }}>
          <h2 className="display d-s" style={{ marginBottom: 14 }}>Download everything</h2>
          <BundleButtons entitlementId={main.id} />
          <p className="small muted" style={{ marginTop: 12 }}>Links are private to you, expire after {config.downloadTtlMin} minutes and refresh whenever you open this page. Up to {config.downloadLimit} downloads per file.</p>
        </section>

        <section style={{ marginTop: 40 }}>
          <h2 className="display d-s" style={{ marginBottom: 12 }}>Listen</h2>
          <ol className="tracklist">{ownedTracks.map((t, i) => <TrackRow key={t.id} release={pr} track={{ ...t, bonus: 0 }} index={i} full />)}</ol>
        </section>

        {ents.map((e) => (
          <section key={e.id} style={{ marginTop: 48 }}>
            <h2 className="display d-s" style={{ marginBottom: 16 }}>Files · {e.edition}</h2>
            <FileList entitlementId={e.id} />
          </section>
        ))}
      </div>
    </div>
  );
}
