import type { Metadata } from "next";
import { Price } from "@/components/AppProvider";
import Link from "next/link";
import { notFound } from "next/navigation";
import FollowForm from "@/components/FollowForm";
import PlayButton from "@/components/PlayButton";
import ReleaseCard, { playable } from "@/components/ReleaseCard";
import TrackRow from "@/components/TrackRow";
import { Verified } from "@/components/icons";
import { one } from "@/lib/db";
import { countryName, flag } from "@/lib/countries";
import { getSettings } from "@/lib/settings";
import { money, RELEASE_TYPE } from "@/lib/format";
import { libraryCustomer } from "@/lib/library";
import { artUrl, bannerUrl, portraitUrl } from "@/lib/media";
import { getArtist } from "@/lib/queries";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = getArtist((await params).slug);
  if (!a) return { title: "Artist not found" };
  return { title: `${a.name} — official store`, description: a.tagline || a.bio?.slice(0, 160), alternates: { canonical: `/artist/${a.slug}` } };
}

const SOCIAL: Record<string, (h: string) => string> = {
  instagram: (h) => `https://instagram.com/${h}`, x: (h) => `https://x.com/${h}`, youtube: (h) => `https://youtube.com/@${h}`, tiktok: (h) => `https://tiktok.com/@${h}`, website: (h) => `https://${h}`,
};

export default async function ArtistPage({ params }: P) {
  const a = getArtist((await params).slug);
  if (!a || a.status !== "active") notFound();
  const customer = await libraryCustomer();
  const following = customer ? !!one("SELECT 1 FROM follows WHERE customer_id = ? AND artist_id = ?", customer.id, a.id) : false;
  const feat = a.releases.find((r) => r.id === a.featured_release_id) ?? a.releases[0];
  const all = a.releases;
  const by = (f: (r: (typeof all)[number]) => boolean) => all.filter(f);
  const groups = ([
    ["albums", "Albums", by((r) => r.type === "album" || r.type === "instrumental")],
    ["eps", "EPs", by((r) => r.type === "ep")],
    ["singles", "Singles", by((r) => r.type === "single")],
    ["exclusive", "Exclusive releases", by((r) => !!r.exclusive)],
    ["free", "Free downloads", by((r) => r.min_price === 0)],
  ] as const).filter(([, , l]) => l.length > 0);
  const ld = { "@context": "https://schema.org", "@type": "MusicGroup", name: a.name, description: a.bio, image: portraitUrl(a), genre: a.genres, foundingLocation: a.location };

  return (
    <div style={{ ["--accent" as any]: a.accent }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="store-hero">
        <div className="banner"><img src={bannerUrl(a)} alt="" /></div>
        <div className="wrap store-id">
          <div className="portrait fade-up"><img src={portraitUrl(a)} alt={`Portrait of ${a.name}`} /></div>
          <div className="fade-up d1">
            <span className="eyebrow" style={{ color: "var(--ink-2)" }}>{a.genres.join(" · ")} — {flag(a.country)} {a.location || countryName(a.country)}</span>
            <h1 className="display store-name" style={{ margin: "10px 0 6px" }}>{a.name}</h1>
            {a.verified ? <span className="verified"><Verified /> Verified artist</span> : <span className="small muted">Independent artist · not yet verified</span>}
            <p className="lede" style={{ marginTop: 14 }}>{a.tagline}</p>
            <div className="store-stats">
              <span><b className="num">{a.releases.length}</b> releases</span>
              <span><b className="num">{a.supporters}</b> supporters</span>
              <span><b className="num">{a.followers}</b> following</span>
              {Object.entries(a.socials).map(([k, v]) => SOCIAL[k] && v && <a key={k} href={SOCIAL[k](v)} className="link" target="_blank" rel="noopener noreferrer">{k === "x" ? "X" : k === "tiktok" ? "TikTok" : k[0].toUpperCase() + k.slice(1)}</a>)}
              {a.website && <a href={`https://${a.website}`} className="link" target="_blank" rel="noopener noreferrer">{a.website.replace(/\/$/, "")} ↗</a>}
            </div>
          </div>
        </div>
      </section>

      {feat && (
        <section className="section-tight">
          <div className="wrap">
            <div className="feat-rel reveal">
              <Link href={`/release/${feat.slug}`} className="art"><img src={artUrl(feat)} alt={`${feat.title} cover art`} /></Link>
              <div>
                <span className="meta">Featured {RELEASE_TYPE[feat.type].toLowerCase()} · {feat.genre}</span>
                <h2 className="display d-l" style={{ margin: "12px 0 16px" }}>{feat.title}</h2>
                <ol className="tracklist" style={{ margin: "16px 0 28px" }}>
                  {feat.tracks.slice(0, 4).map((t, i) => <TrackRow key={t.id} release={playable(feat)} track={t} index={i} />)}
                </ol>
                <div className="row">
                  <Link href={`/release/${feat.slug}`} className="btn btn-signal">{feat.min_price === 0 ? "Download free" : <>Buy from <Price cents={feat.min_price} /></>}</Link>
                  <PlayButton release={playable(feat)} label />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {a.releases.length > 0 && (
        <section className="section-tight" id="music">
          <div className="wrap">
            <div className="sec-head" style={{ marginBottom: 20 }}><h2 className="display d-m">Music</h2><span className="small muted">{a.releases.length} {a.releases.length === 1 ? "release" : "releases"}</span></div>
            <nav className="row store-tabs" aria-label="Release types" style={{ gap: 8, marginBottom: 40 }}>
              {groups.map(([id, label, list]) => <a key={id} href={`#${id}`} className="chip">{label} <span className="muted">{list.length}</span></a>)}
            </nav>
            {groups.map(([id, label, list]) => (
              <div key={id} id={id} className="store-group">
                <h3 className="display d-s" style={{ marginBottom: 20 }}>{label}</h3>
                <div className="grid-cards">{list.map((r) => <ReleaseCard key={r.id} r={r} />)}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      {a.releases.length === 0 && (
        <section className="section-tight"><div className="wrap"><div className="empty"><p className="display d-s">New music is on the way.</p><p className="muted">Follow {a.name} below to hear the moment it lands.</p></div></div></section>
      )}

      <section className="section">
        <div className="wrap about">
          <div className="reveal">
            <span className="eyebrow">About</span>
            <p className="lede" style={{ marginTop: 20, fontSize: 19 }}>{a.bio}</p>
          </div>
          <div className="reveal">
            <blockquote className="quote" style={{ marginTop: 0 }}>“{a.statement}”</blockquote>
            <p className="small muted">— {a.name}</p>
          </div>
        </div>
      </section>

      <section className="section-tight" style={{ paddingBottom: 120 }}>
        <div className="wrap">
          <div className="support-band reveal">
            <div>
              <h2 className="display d-l" style={{ marginBottom: 12 }}>Support {a.name} directly.</h2>
              <p style={{ margin: 0, maxWidth: "48ch" }}>{100 - getSettings().commissionBps / 100}% of every purchase goes straight to {a.name}. Follow to get an email when they release something new — no algorithm in between.</p>
            </div>
            <FollowForm artistId={a.id} artistName={a.name} following={following} known={!!customer} />
          </div>
          <p className="small muted" style={{ marginTop: 20 }}>Merch and bundles from {a.name} — coming soon.</p>
        </div>
      </section>
    </div>
  );
}
