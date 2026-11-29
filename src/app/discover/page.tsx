import type { Metadata } from "next";
import Link from "next/link";
import ReleaseCard from "@/components/ReleaseCard";
import SearchBox from "@/components/SearchBox";
import SongResults from "@/components/SongResults";
import { Verified } from "@/components/icons";
import { countryName, flag } from "@/lib/countries";
import { artUrl, portraitUrl } from "@/lib/media";
import { artistCountries, listArtists, listReleases, searchTracks } from "@/lib/queries";
import { genreBySlug, listGenres } from "@/lib/settings";

export const dynamic = "force-dynamic";
type SP = Promise<Record<string, string | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const g = sp.genre ? genreBySlug(sp.genre)?.name : undefined;
  return { title: g ? `${g} music — buy direct from artists` : "Discover independent music", description: "Browse albums, EPs, singles and free downloads from independent artists. Preview before you buy." };
}

const SORTS = [["trending", "Trending"], ["new", "Newest"], ["best", "Best selling"], ["price", "Price"]] as const;
const TYPES = [["", "All"], ["album", "Albums"], ["ep", "EPs"], ["single", "Singles"], ["instrumental", "Instrumental"]] as const;

export default async function Discover({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const genres = listGenres();
  const genre = sp.genre ? genreBySlug(sp.genre)?.name : undefined;
  const sort = (SORTS.some(([s]) => s === sp.sort) ? sp.sort : "trending") as (typeof SORTS)[number][0];
  const q = sp.q?.trim().slice(0, 80) || undefined;
  const exclusive = sp.exclusive === "1";
  const featured = sp.featured === "1";
  const free = sp.free === "1";
  const country = sp.country && /^[A-Z]{2}$/.test(sp.country) ? sp.country : undefined;
  const type = TYPES.some(([t]) => t && t === sp.type) ? sp.type : undefined;
  const results = listReleases({ genre, sort, q, exclusive, featured, type, free, country, limit: 60 });
  const songs = q ? searchTracks(q, 10).map((t) => ({ ...t, art: artUrl({ id: t.release_id, artwork: t.artwork }) })) : [];
  const filtered = !!(genre || q || exclusive || featured || type || free || country);
  const artists = listArtists(q ? 30 : 12, { q, genre, country });
  const countries = artistCountries();

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const next = { genre: sp.genre, sort: sp.sort, q: sp.q, exclusive: sp.exclusive, type: sp.type, featured: sp.featured, free: sp.free, country: sp.country, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return `/discover${s ? "?" + s : ""}`;
  };
  const heading = q ? `“${q}”` : genre ?? (exclusive ? "Only on Pressing" : free ? "Free downloads" : featured ? "Featured" : country ? `Music from ${countryName(country)}` : "Discover");

  return (
    <div className="wrap page-top">
      <span className="eyebrow">{filtered ? `${results.length} ${results.length === 1 ? "release" : "releases"}${q ? ` · ${songs.length} songs · ${artists.length} artists` : ""}` : "The whole marketplace"}</span>
      <h1 className="display d-xl" style={{ margin: "14px 0 28px" }}>{heading}</h1>
      <SearchBox initial={q ?? ""} autoFocus={sp.focus === "search"} />

      <div className="row filter-row" style={{ margin: "28px 0 12px", gap: 8 }} role="navigation" aria-label="Genres">
        <Link className={`chip ${!genre ? "on" : ""}`} href={href({ genre: undefined })}>All genres</Link>
        {genres.map((g) => <Link key={g.slug} className={`chip ${genre === g.name ? "on" : ""}`} href={href({ genre: g.slug })} aria-current={genre === g.name ? "page" : undefined}>{g.name}</Link>)}
      </div>
      <div className="row" style={{ justifyContent: "space-between", borderBottom: "1px solid var(--line)", paddingBottom: 14, marginBottom: 40, gap: 16 }}>
        <div className="row" style={{ gap: 18 }}>
          {TYPES.map(([t, l]) => <Link key={l} href={href({ type: t || undefined })} className={`small ${(type ?? "") === t ? "" : "muted"}`}>{l}</Link>)}
          <Link href={href({ free: free ? undefined : "1" })} className={`small ${free ? "" : "muted"}`}>{free ? "✓ " : ""}Free</Link>
          <Link href={href({ exclusive: exclusive ? undefined : "1" })} className={`small ${exclusive ? "" : "muted"}`}>{exclusive ? "✓ " : ""}Exclusives</Link>
        </div>
        <div className="row" style={{ gap: 18 }}>
          <span className="meta">Sort</span>
          {SORTS.map(([s, l]) => <Link key={s} href={href({ sort: s })} className={`small ${sort === s ? "" : "muted"}`} aria-current={sort === s ? "true" : undefined}>{l}</Link>)}
        </div>
      </div>

      {songs.length > 0 && (
        <section style={{ marginBottom: 64 }}>
          <h2 className="display d-m" style={{ marginBottom: 16 }}>Songs</h2>
          <SongResults songs={songs} />
        </section>
      )}

      {(q || !filtered) && artists.length > 0 && (
        <section style={{ marginBottom: 72 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 20 }}>
            <h2 className="display d-m">{q ? "Artists" : "Artists to know"}</h2>
            <Link href="/artists" className="link small">All artists</Link>
          </div>
          <div className="rail" style={{ gridAutoColumns: "minmax(170px, 1fr)" }}>
            {artists.map((a) => (
              <Link key={a.id} href={`/artist/${a.slug}`} className="card" style={{ ["--accent" as any]: a.accent }}>
                <div className="portrait"><img src={portraitUrl(a)} alt={`Portrait of ${a.name}`} loading="lazy" /></div>
                <div className="card-body"><span className="card-title" style={{ fontSize: 22 }}>{a.name} {a.verified ? <span className="verified" style={{ verticalAlign: 2 }}><Verified size={14} /></span> : null}</span><span className="small muted">{flag(a.country)} {a.location}</span></div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!filtered && <h2 className="display d-m" style={{ marginBottom: 24 }}>{SORTS.find(([s]) => s === sort)?.[1]} releases</h2>}
      {results.length ? (
        <div className="grid-cards">{results.map((r, i) => <ReleaseCard key={r.id} r={r} priority={i < 4} />)}</div>
      ) : (
        <div className="empty">
          <p className="display d-s">Nothing on this shelf yet.</p>
          <p className="muted">Try another genre, or <Link className="link" href="/discover">browse everything</Link>.</p>
        </div>
      )}

      <section style={{ margin: "88px 0 120px" }}>
        <h2 className="display d-s" style={{ marginBottom: 16 }}>Browse by country</h2>
        <div className="row" style={{ gap: 8 }}>
          <Link className={`chip ${!country ? "on" : ""}`} href={href({ country: undefined })}>Everywhere</Link>
          {countries.map((c) => <Link key={c.country} className={`chip ${country === c.country ? "on" : ""}`} href={href({ country: c.country })}>{flag(c.country)} {countryName(c.country)} <span className="muted">{c.n}</span></Link>)}
        </div>
      </section>
    </div>
  );
}
