import type { Metadata } from "next";
import { Price } from "@/components/AppProvider";
import Link from "next/link";
import { notFound } from "next/navigation";
import BuyPanel from "@/components/BuyPanel";
import ReportButton from "@/components/ReportButton";
import { currentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import PlayButton, { Vinyl } from "@/components/PlayButton";
import ReleaseCard, { playable } from "@/components/ReleaseCard";
import TrackRow from "@/components/TrackRow";
import TrackBuy from "@/components/TrackBuy";
import ViewEvent from "@/components/ViewEvent";
import WishlistButton from "@/components/WishlistButton";
import { one } from "@/lib/db";
import { Verified } from "@/components/icons";
import { date, money, RELEASE_TYPE, totalDuration } from "@/lib/format";
import { libraryCustomer, ownedReleaseIds } from "@/lib/library";
import { artUrl } from "@/lib/media";
import { getRelease, listReleases } from "@/lib/queries";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = getRelease((await params).slug);
  if (!r || !r.visible) return { title: "Not found", robots: { index: false } };
  const d = `${RELEASE_TYPE[r.type]} by ${r.artist_name}. Buy direct from ${money(r.min_price)} — lossless downloads, 90% to the artist.`;
  return { title: `${r.title} — ${r.artist_name}`, description: d, openGraph: { title: `${r.title} by ${r.artist_name}`, description: d, type: "music.album" }, alternates: { canonical: `/release/${r.slug}` } };
}

export default async function ReleasePage({ params }: P) {
  const r = getRelease((await params).slug);
  if (!r) notFound();
  const viewer = await currentUser();
  const isOwner = viewer?.role === "artist" && r.artist.user_id === viewer.id;
  const isAdmin = viewer?.role === "admin";
  if (!r.visible && !isOwner && !isAdmin) notFound();
  const { commissionBps } = getSettings();
  const customer = await libraryCustomer();
  const owned = customer ? ownedReleaseIds(customer.id).has(r.id) : false;
  const saved = customer ? !!one("SELECT 1 FROM wishlist WHERE customer_id = ? AND release_id = ?", customer.id, r.id) : false;
  const art = artUrl(r);
  const pr = playable(r);
  const total = r.allTracks.reduce((s, t) => s + t.duration_sec, 0);
  const more = listReleases({ artistId: r.artist_id, limit: 5 }).filter((x) => x.id !== r.id).slice(0, 4);
  const bonusLabel = r.editions.filter((e) => e.include_bonus).map((e) => e.name.replace(" Edition", "")).join(" & ") || "Deluxe";
  const jsonLd = {
    "@context": "https://schema.org", "@type": "MusicAlbum", name: r.title, image: art, datePublished: r.release_date,
    byArtist: { "@type": "MusicGroup", name: r.artist_name }, numTracks: r.allTracks.length, genre: r.genre,
    track: r.allTracks.map((t) => ({ "@type": "MusicRecording", name: t.title, position: t.position })),
    offers: r.editions.map((e) => ({ "@type": "Offer", name: e.name, price: (e.price_cents / 100).toFixed(2), priceCurrency: "USD", availability: e.limit_qty != null && e.sold_qty >= e.limit_qty ? "https://schema.org/SoldOut" : "https://schema.org/InStock" })),
  };

  return (
    <div style={{ ["--accent" as any]: r.accent }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ViewEvent releaseId={r.id} />
      {!r.visible && (
        <div className="wrap" style={{ paddingTop: 88 }}>
          <div className="notice warn" style={{ marginBottom: -72 }}>
            <strong>Not visible to fans.</strong> {r.moderation === "pending" ? "This release is waiting for moderation review." : r.moderation === "rejected" ? "This release was sent back for changes." : r.moderation === "removed" ? "This release was removed by moderation." : r.artist.status !== "active" ? "The artist's account is suspended." : `Status: ${r.status}.`} {isAdmin ? <Link className="link" href="/admin/releases?filter=pending">Review in admin →</Link> : null}
          </div>
        </div>
      )}
      <div className="wrap rel">
        <div className="rel-art">
          <div className="stage">
            <Vinyl releaseId={r.id} />
            <div className="art" style={{ position: "relative" }}><img src={art} alt={`${r.title} cover art`} width={1000} height={1000} fetchPriority="high" /></div>
          </div>
          <div className="row" style={{ marginTop: 24, gap: 10 }}>
            <PlayButton release={pr} label full={owned} />
            {!owned && <WishlistButton releaseId={r.id} saved={saved} />}
            <span className="small muted">{owned ? "You own this — full tracks" : "30-second previews"}</span>
          </div>
        </div>

        <div>
          <Link href={`/artist/${r.artist_slug}`} className="row" style={{ gap: 8 }}>
            <span style={{ fontSize: 17 }}>{r.artist_name}</span>{r.artist.verified ? <span className="verified"><Verified /></span> : null}
          </Link>
          <h1 className="display d-xl">{r.title}</h1>
          <div className="rel-meta">
            <span>{RELEASE_TYPE[r.type]}</span><span>{r.genre}</span><span>{date(r.release_date)}</span>
            <span>{r.allTracks.length} tracks · {totalDuration(total)}</span>
          </div>
          {r.exclusive ? <div style={{ marginTop: 16 }}><span className="tag tag-signal">Only on Pressing — not on streaming</span></div> : null}
          <p className="lede" style={{ marginTop: 24 }}>{r.description}</p>

          {owned ? (
            <div className="notice good" style={{ margin: "28px 0" }}>
              <strong>This is in your library.</strong> <Link className="link" href={`/library/${r.slug}`}>Download or play the full release →</Link>
            </div>
          ) : null}

          <BuyPanel
            release={{ id: r.id, slug: r.slug, title: r.title, artist: r.artist_name, art }}
            editions={r.editions.map((e) => ({ id: e.id, code: e.code, name: e.name, price_cents: e.price_cents, pwyw: !!e.pay_what_you_want, includes: e.includes, formats: e.formats, limit: e.limit_qty, sold: e.sold_qty }))}
            supporters={r.supporters} commissionBps={commissionBps}
          />

          <section style={{ marginTop: 56 }} aria-labelledby="tl">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
              <h2 id="tl" className="display d-s">Tracklist</h2>
              {r.track_price_cents ? <span className="small muted">Tracks <Price cents={r.track_price_cents} /> each</span> : null}
            </div>
            <ol className="tracklist">
              {r.allTracks.map((t, i) => (
                <TrackRow key={t.id} release={pr} track={t} index={i} full={owned} bonusLabel={bonusLabel}
                  extra={!owned && r.track_price_cents && !t.bonus ? <TrackBuy line={{ releaseId: r.id, trackId: t.id, title: t.title, artist: r.artist_name, art, label: "Single track · MP3 + WAV", priceCents: r.track_price_cents, releaseSlug: r.slug }} /> : null} />
              ))}
            </ol>
          </section>
          {r.credits && <p className="small muted" style={{ marginTop: 28 }}>{r.credits}</p>}
          <div style={{ marginTop: 20 }}><ReportButton releaseId={r.id} /></div>
        </div>
      </div>

      {more.length > 0 && (
        <section className="section">
          <div className="wrap">
            <div className="sec-head"><h2 className="display d-m">More from {r.artist_name}</h2><Link href={`/artist/${r.artist_slug}`} className="link small">Visit storefront</Link></div>
            <div className="grid-cards">{more.map((x) => <ReleaseCard key={x.id} r={x} />)}</div>
          </div>
        </section>
      )}
    </div>
  );
}
