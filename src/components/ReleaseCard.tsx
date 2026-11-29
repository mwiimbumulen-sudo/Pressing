import Link from "next/link";
import { Price } from "@/components/AppProvider";
import PlayButton from "./PlayButton";
import { money, RELEASE_TYPE } from "@/lib/format";
import { artUrl } from "@/lib/media";
import type { ReleaseCard as RC } from "@/lib/queries";

export function playable(r: RC) {
  return { id: r.id, slug: r.slug, title: r.title, artist_name: r.artist_name, artist_slug: r.artist_slug, art: artUrl(r), tracks: r.tracks };
}

export default function ReleaseCard({ r, large, priority }: { r: RC; large?: boolean; priority?: boolean }) {
  const left = r.limited_left;
  return (
    <article className={`card ${large ? "card-lg" : ""}`}>
      <div style={{ position: "relative" }}>
      <Link href={`/release/${r.slug}`} aria-label={`${r.title} by ${r.artist_name}`}>
        <div className="art">
          <img src={artUrl(r)} alt={`${r.title} cover art`} loading={priority ? "eager" : "lazy"} decoding="async" width={1000} height={1000} />
          <div className="card-badges">
            {r.exclusive ? <span className="tag tag-signal">Only here</span> : null}
            {r.min_price === 0 ? <span className="tag tag-free">Free</span> : null}
            {left != null && left > 0 && left < 400 ? <span className="tag">{left} left</span> : null}
          </div>
        </div>
      </Link>
      {r.tracks.length > 0 && <div className="card-play"><PlayButton release={playable(r)} size={large ? "md" : "sm"} /></div>}
      </div>
      <div className="card-body">
        <span className="meta">{RELEASE_TYPE[r.type]} · {r.genre}</span>
        <Link href={`/release/${r.slug}`} className="card-title">{r.title}</Link>
        <Link href={`/artist/${r.artist_slug}`} className="card-artist">{r.artist_name}</Link>
        <div className="card-foot">
          <span className="price num">{r.min_price === 0 ? "Free" : <>{r.editions_count > 1 ? "From " : ""}<Price cents={r.min_price} /></>}</span>
          <Link href={`/release/${r.slug}`} className="btn btn-ghost btn-xs">{r.min_price === 0 ? "Download" : "Buy"}</Link>
        </div>
      </div>
    </article>
  );
}
