import Link from "next/link";
import { Verified } from "@/components/icons";
import { countryName, flag } from "@/lib/countries";
import { portraitUrl } from "@/lib/media";
import { artistCountries, listArtists } from "@/lib/queries";
import { genreBySlug, listGenres } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Artists", description: "Discover independent artists selling their music directly on Pressing." };

export default async function Artists({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const genre = sp.genre ? genreBySlug(sp.genre)?.name : undefined;
  const country = sp.country && /^[A-Z]{2}$/.test(sp.country) ? sp.country : undefined;
  const sort = sp.sort === "new" ? "new" : sp.sort === "name" ? "name" : "supporters";
  const artists = listArtists(200, { genre, country, sort });
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ genre: sp.genre, country: sp.country, sort: sp.sort, ...patch })) if (v) p.set(k, v);
    return `/artists${p.size ? "?" + p : ""}`;
  };
  return (
    <div className="wrap page-top" style={{ paddingBottom: 120 }}>
      <span className="eyebrow"><span className="dot" />{artists.length} independent artists{genre ? ` in ${genre}` : ""}{country ? ` from ${countryName(country)}` : ""}</span>
      <h1 className="display d-xl" style={{ margin: "14px 0 32px", maxWidth: "12ch" }}>The people behind the sound.</h1>
      <div className="row filter-row" style={{ gap: 8, marginBottom: 10 }}>
        <Link className={`chip ${!genre ? "on" : ""}`} href={href({ genre: undefined })}>All genres</Link>
        {listGenres().map((g) => <Link key={g.slug} className={`chip ${genre === g.name ? "on" : ""}`} href={href({ genre: g.slug })}>{g.name}</Link>)}
      </div>
      <div className="row filter-row" style={{ gap: 8, marginBottom: 14 }}>
        <Link className={`chip ${!country ? "on" : ""}`} href={href({ country: undefined })}>Everywhere</Link>
        {artistCountries().map((c) => <Link key={c.country} className={`chip ${country === c.country ? "on" : ""}`} href={href({ country: c.country })}>{flag(c.country)} {countryName(c.country)}</Link>)}
      </div>
      <div className="row" style={{ gap: 18, borderBottom: "1px solid var(--line)", paddingBottom: 14, marginBottom: 40 }}>
        <span className="meta">Sort</span>
        {[["supporters", "Most supported"], ["new", "Newest"], ["name", "A–Z"]].map(([s, l]) => <Link key={s} href={href({ sort: s === "supporters" ? undefined : s })} className={`small ${sort === s ? "" : "muted"}`}>{l}</Link>)}
      </div>
      {artists.length === 0 ? <div className="empty muted">No artists match those filters yet.</div> : (
        <div className="grid-cards" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))" }}>
          {artists.map((a) => (
            <Link key={a.id} href={`/artist/${a.slug}`} className="card" style={{ ["--accent" as any]: a.accent }}>
              <div className="portrait"><img src={portraitUrl(a)} alt={`Portrait of ${a.name}`} loading="lazy" /></div>
              <div className="card-body">
                <span className="meta">{a.genres.join(" · ")}</span>
                <span className="card-title">{a.name} {a.verified ? <span className="verified" style={{ verticalAlign: 2 }}><Verified size={15} /></span> : null}</span>
                <span className="small muted">{flag(a.country)} {a.location} · {a.release_count} releases · {a.supporters} supporters</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      <div className="support-band" style={{ marginTop: 96, ["--accent" as any]: "#e0b45a" }}>
        <div><h2 className="display d-l" style={{ marginBottom: 10 }}>Are you an artist?</h2><p style={{ margin: 0 }}>Open your own store in minutes. Upload music, set your prices, keep 90% of every sale.</p></div>
        <Link href="/signup?role=artist" className="btn btn-primary btn-lg">Open your store</Link>
      </div>
    </div>
  );
}
