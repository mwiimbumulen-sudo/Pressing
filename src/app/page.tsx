import Link from "next/link";
import { Price } from "@/components/AppProvider";
import ReleaseCard, { playable } from "@/components/ReleaseCard";
import PlayButton, { Vinyl } from "@/components/PlayButton";
import TrackRow from "@/components/TrackRow";
import { Arrow, Verified } from "@/components/icons";
import { all, one } from "@/lib/db";
import { money, RELEASE_TYPE } from "@/lib/format";
import { flag } from "@/lib/countries";
import { getSettings, listGenres } from "@/lib/settings";
import { artUrl, portraitUrl } from "@/lib/media";
import { getArtist, genreCounts, listArtists, listReleases } from "@/lib/queries";

export const dynamic = "force-dynamic";

const countryName = (c: string | null) => {
  try { return c ? new Intl.DisplayNames(["en"], { type: "region" }).of(c) : null; } catch { return null; }
};

export default function Home() {
  const settings = getSettings();
  const share = 100 - settings.commissionBps / 100;
  const featured = listReleases({ featured: true, sort: "best", limit: 5 });
  const heroPick = settings.heroReleaseId ? listReleases({ limit: 200 }).find((r) => r.id === settings.heroReleaseId) : undefined;
  const hero = heroPick ?? featured[0];
  const trending = listReleases({ sort: "trending", limit: 8 });
  const freebies = listReleases({ free: true, sort: "new", limit: 4 });
  const featuredArtists = listArtists(10, { featured: true });
  const genres = listGenres();
  const fresh = listReleases({ sort: "new", limit: 8 });
  const best = listReleases({ sort: "best", limit: 5 });
  const exclusives = listReleases({ exclusive: true, sort: "new", limit: 4 });
  const counts = Object.fromEntries(genreCounts().map((g) => [g.genre, g.n]));
  const genreArt = Object.fromEntries(genres.map((g) => [g.name, listReleases({ genre: g.name, limit: 1 })[0]]));
  const spotSlug = listArtists(200).find((a) => a.id === settings.spotlightArtistId)?.slug ?? featuredArtists[0]?.slug ?? "thegenesis";
  const spotlight = getArtist(spotSlug)!;
  const spotRelease = spotlight.releases.find((r) => r.id === spotlight.featured_release_id) ?? spotlight.releases[0];
  const paidMonth = one<{ c: number }>("SELECT COALESCE(SUM(artist_cents),0) c FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.status='paid' AND o.paid_at > datetime('now','-30 days')")!.c;
  const artistCount = one<{ n: number }>("SELECT COUNT(*) n FROM artists WHERE status = 'active' AND onboarded = 1")!.n;
  const recent = all<any>(`SELECT o.country, r.title, a.name FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN releases r ON r.id = oi.release_id
    JOIN artists a ON a.id = r.artist_id WHERE o.status = 'paid' ORDER BY o.paid_at DESC LIMIT 14`);
  const ticker = recent.map((x) => `Someone in ${countryName(x.country) ?? "the world"} just bought ${x.title} by ${x.name}`);

  return (
    <>
      {/* ── HERO ── */}
      <section className="hero">
        <div className="hero-bg"><div className="light" /><div className="grooves" />
          <svg className="hero-wave" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 60 C 120 20, 240 100, 360 60 S 600 20, 720 60 960 100, 1080 60 1320 20, 1440 60" />
            <path d="M0 70 C 160 40, 280 110, 420 70 S 660 30, 800 70 1040 110, 1180 70 1360 40, 1440 70" opacity=".5" />
          </svg>
        </div>
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow fade-up"><span className="dot" />Independent music, sold direct</span>
            <h1 className="display d-xxl fade-up d1">Music deserves more than <em>a&nbsp;stream.</em></h1>
            <p className="lede fade-up d2">Buy albums, singles and exclusive editions directly from the artists who made them. Lossless downloads, bonus material, yours forever — and {share}% of every sale goes to the artist.</p>
            <div className="hero-ctas fade-up d3">
              <Link href="/discover" className="btn btn-primary btn-lg">Explore music <Arrow size={18} /></Link>
              <Link href="/sell" className="btn btn-ghost btn-lg">Sell your music</Link>
            </div>
            <div className="hero-proof fade-up d3">
              <div><b>{share}%</b><span>of every sale to the artist</span></div>
              <div><b className="num"><Price cents={paidMonth} /></b><span>paid to artists in 30 days</span></div>
              <div><b className="num">{artistCount}</b><span>independent artists selling direct</span></div>
            </div>
          </div>
          {hero && (
            <div className="hero-art fade-up d2">
              <Vinyl releaseId={hero.id} />
              <Link href={`/release/${hero.slug}`} className="sleeve art" aria-label={`${hero.title} by ${hero.artist_name}`}>
                <img src={artUrl(hero)} alt={`${hero.title} cover art`} width={1000} height={1000} fetchPriority="high" />
              </Link>
              <div className="play-float">
                <PlayButton release={playable(hero)} size="sm" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: 14.5 }}>{hero.title}</div>
                  <small>{hero.artist_name} · {RELEASE_TYPE[hero.type]} · from <Price cents={hero.min_price} /></small>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {ticker.length > 0 && (
        <div className="ticker" aria-label="Recent purchases">
          <div className="ticker-track">{[...ticker, ...ticker].map((t, i) => <span key={i} aria-hidden={i >= ticker.length}>{t}</span>)}</div>
        </div>
      )}

      {/* ── FEATURED ── */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head reveal">
            <div><span className="index">01 — Featured</span><h2 className="display d-l">This week on the shelf</h2></div>
            <Link href="/discover?featured=1" className="btn btn-ghost btn-sm">All featured <Arrow size={16} /></Link>
          </div>
          <div className="grid-feature reveal">
            {featured.map((r, i) => <ReleaseCard key={r.id} r={r} large={i === 0} priority={i === 0} />)}
          </div>
        </div>
      </section>

      {/* ── FEATURED ARTISTS ── */}
      {featuredArtists.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="sec-head reveal">
              <div><span className="index">02 — The artists</span><h2 className="display d-l">{artistCount} independent artists. One shelf.</h2></div>
              <div className="row"><Link href="/artists" className="btn btn-ghost btn-sm">All artists <Arrow size={16} /></Link><Link href="/sell" className="btn btn-ghost btn-sm">Open your store</Link></div>
            </div>
            <div className="rail reveal" style={{ gridAutoColumns: "minmax(200px, 1fr)" }}>
              {featuredArtists.map((a) => (
                <Link key={a.id} href={`/artist/${a.slug}`} className="card artist-card" style={{ ["--accent" as any]: a.accent }}>
                  <div className="portrait"><img src={portraitUrl(a)} alt={`Portrait of ${a.name}`} loading="lazy" /></div>
                  <div className="card-body">
                    <span className="meta">{flag(a.country)} {a.location}</span>
                    <span className="card-title">{a.name}{a.verified ? <span className="verified" style={{ marginLeft: 6, verticalAlign: 2 }}><Verified size={14} /></span> : null}</span>
                    <span className="small muted">{a.genres.join(" · ")} · {a.release_count} releases</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── TRENDING ── */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="sec-head reveal">
            <div><span className="index">03 — Trending</span><h2 className="display d-l">What fans are playing this week</h2></div>
            <Link href="/discover?sort=trending" className="btn btn-ghost btn-sm">See all <Arrow size={16} /></Link>
          </div>
          <div className="rail reveal" style={{ gridAutoColumns: "minmax(220px, 1fr)" }}>
            {trending.map((r) => <ReleaseCard key={r.id} r={r} />)}
          </div>
        </div>
      </section>

      {/* ── DISCOVER ── */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="sec-head reveal">
            <div><span className="index">04 — Discover</span><h2 className="display d-l">Find your sound</h2></div>
            <div className="row">
              <Link href="/discover?sort=new" className="chip">New releases</Link>
              <Link href="/artists" className="chip">Featured artists</Link>
              <Link href="/discover?sort=best" className="chip">Best sellers</Link>
              <Link href="/discover?exclusive=1" className="chip">Exclusive releases</Link>
            </div>
          </div>
          <div className="genres reveal">
            {genres.map((g) => (
              <Link key={g.slug} href={`/discover?genre=${g.slug}`} className="genre">
                {genreArt[g.name] && <div className="genre-art"><img src={artUrl(genreArt[g.name])} alt="" loading="lazy" /></div>}
                <span className="meta">{counts[g.name] ?? 0} {counts[g.name] === 1 ? "release" : "releases"}</span>
                <span className="display">{g.name}</span>
              </Link>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: "56px clamp(32px,5vw,80px)", marginTop: 96 }}>
            <div className="reveal">
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 24 }}>
                <h3 className="display d-m">New releases</h3><Link className="link small" href="/discover?sort=new">See all</Link>
              </div>
              <div className="rail" style={{ gridAutoColumns: "minmax(200px, 1fr)" }}>
                {fresh.slice(0, 4).map((r) => <ReleaseCard key={r.id} r={r} />)}
              </div>
            </div>
            <div className="reveal">
              <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
                <h3 className="display d-m">Best sellers</h3><Link className="link small" href="/discover?sort=best">Top 50</Link>
              </div>
              <div className="chart-list">
                {best.map((r, i) => (
                  <div className="chart-row" key={r.id}>
                    <span className="rank num">{i + 1}</span>
                    <Link href={`/release/${r.slug}`} className="art"><img src={artUrl(r)} alt="" loading="lazy" /></Link>
                    <div style={{ minWidth: 0 }}>
                      <Link href={`/release/${r.slug}`} style={{ fontWeight: 500, display: "block" }}>{r.title}</Link>
                      <Link href={`/artist/${r.artist_slug}`} className="small muted">{r.artist_name}</Link>
                    </div>
                    <span className="small muted hide-s num"><Price cents={r.min_price} free="Free" /></span>
                    <PlayButton release={playable(r)} size="sm" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── WHY DIRECT ── */}
      <section className="section paper">
        <div className="wrap">
          <span className="index meta reveal" style={{ display: "block", marginBottom: 24 }}>05 — Why buy direct</span>
          <h2 className="display d-xl reveal" style={{ maxWidth: "15ch" }}>Streaming lets you listen. <em>Buying lets you support.</em></h2>
          <div className="compare reveal">
            <div><span className="meta">1,000 streams pays an artist about</span><b className="num"><Price cents={340} /></b><span className="small">Spread across labels, distributors and platforms.</span></div>
            <div><span className="meta" style={{ color: "#a59d90" }}>One album on Pressing pays the artist</span><b className="num"><Price cents={900 - Math.round(9 * settings.commissionBps / 100)} /></b><span className="small" style={{ color: "#c9c1b3" }}>On a <Price cents={900} /> Standard Edition.</span></div>
          </div>
          <div className="why-grid reveal">
            {[
              ["Direct artist support", `${share}% of what you pay goes to the artist. No label advances to recoup, no middlemen.`],
              ["Studio-quality files", "Download lossless WAV and FLAC, or MP3 320. The master, exactly as it was signed off."],
              ["Music you can't stream", "Deluxe editions, acoustic versions, instrumentals and early access that only exist here."],
              ["Bonus content", "Digital booklets, lyrics, alternate artwork and studio session films with every edition."],
              ["Yours to keep", "No subscription. Files that live on your device, and a library that never takes them back."],
              ["A real connection", "Follow the artists you back and hear from them directly when something new is pressed."],
            ].map(([h, p], i) => (
              <div className="why" key={h}><span className="n">0{i + 1}</span><h3>{h}</h3><p>{p}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SPOTLIGHT ── */}
      <section className="section" style={{ ["--accent" as any]: spotlight.accent }}>
        <div className="wrap spot">
          <figure className="portrait reveal" style={{ margin: 0 }}>
            <img src={portraitUrl(spotlight)} alt={`Portrait of ${spotlight.name}`} loading="lazy" />
            <figcaption className="meta" style={{ color: "var(--ink)" }}>{spotlight.location}</figcaption>
          </figure>
          <div className="reveal">
            <span className="eyebrow">06 — Artist in focus</span>
            <h2 className="display d-xl" style={{ margin: "20px 0 8px" }}>{spotlight.name}</h2>
            {spotlight.verified ? <span className="verified"><Verified /> Verified artist · {spotlight.supporters} supporters</span> : null}
            <p className="lede" style={{ marginTop: 24 }}>{spotlight.bio}</p>
            <blockquote className="quote">“{spotlight.statement}”</blockquote>
            {spotRelease && (
              <>
                <div className="row" style={{ gap: 16 }}>
                  <div className="art" style={{ width: 64, borderRadius: 4 }}><img src={artUrl(spotRelease)} alt="" /></div>
                  <div><div className="meta">Featured project</div><Link href={`/release/${spotRelease.slug}`} className="d-s display">{spotRelease.title}</Link></div>
                </div>
                <ol className="mini-tracks tracklist">
                  {spotRelease.tracks.slice(0, 3).map((t, i) => <TrackRow key={t.id} release={playable(spotRelease)} index={i} track={t} />)}
                </ol>
              </>
            )}
            <div className="row">
              <Link href={`/artist/${spotlight.slug}`} className="btn btn-primary">Visit the storefront <Arrow size={16} /></Link>
              {spotRelease && <Link href={`/release/${spotRelease.slug}`} className="btn btn-ghost">Buy {spotRelease.title}</Link>}
            </div>
          </div>
        </div>
      </section>

      {/* ── EXCLUSIVE ── */}
      <section className="section" style={{ background: "var(--bg-2)" }}>
        <div className="wrap">
          <div className="sec-head reveal">
            <div>
              <span className="index">07 — Exclusive</span>
              <h2 className="display d-l">Only on Pressing.</h2>
              <p className="lede" style={{ marginTop: 16 }}>Music that will never appear on a streaming service. When a limited edition sells out, it's gone.</p>
              <div className="excl-kinds">
                {["Deluxe editions", "Acoustic versions", "Instrumentals", "Behind the scenes", "Early access", "Limited digital releases", "Bonus tracks"].map((k) => <span key={k} className="chip">{k}</span>)}
              </div>
            </div>
          </div>
          <div className="grid-cards reveal">
            {exclusives.map((r) => (
              <div key={r.id}>
                <ReleaseCard r={r} />
                {r.limited_left != null && (
                  <div className="limited small muted">Exclusive Edition · numbered<div className="meter"><i style={{ width: `${Math.max(4, 100 - (r.limited_left / 500) * 100)}%` }} /></div></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {freebies.length > 0 && (
        <section className="section-tight">
          <div className="wrap">
            <div className="sec-head reveal"><div><span className="index">08 — Free</span><h2 className="display d-m">Free downloads</h2><p className="muted" style={{ margin: "10px 0 0" }}>Artists giving music away. Download it, or pay what you want.</p></div>
              <Link href="/discover?free=1" className="link small">All free music</Link></div>
            <div className="grid-cards reveal">{freebies.map((r) => <ReleaseCard key={r.id} r={r} />)}</div>
          </div>
        </section>
      )}

      {/* ── FINAL CTA ── */}
      <section className="final">
        <div className="wrap reveal">
          <span className="eyebrow"><span className="dot" />{artistCount} independent artists and counting</span>
          <h2 className="display d-xl" style={{ marginTop: 28 }}>Your favourite artists deserve your support.</h2>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link href="/discover" className="btn btn-primary btn-lg">Discover music</Link>
            <Link href="/sell" className="btn btn-ghost btn-lg">Start selling</Link>
          </div>
        </div>
      </section>
    </>
  );
}
