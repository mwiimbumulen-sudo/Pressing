"use client";
import Link from "next/link";
import { usePlayer } from "./AppProvider";
import TrackBuy from "./TrackBuy";
import { Pause, Play } from "./icons";
import { duration } from "@/lib/format";

type Song = { id: string; title: string; duration_sec: number; release_id: string; slug: string; release_title: string; art: string; artist_name: string; artist_slug: string; track_price_cents: number | null };

/** Song-level search results: play a preview or buy the single track. */
export default function SongResults({ songs }: { songs: Song[] }) {
  const p = usePlayer();
  return (
    <ol className="tracklist">
      {songs.map((s) => {
        const active = p.isCurrent(s.id);
        const click = () => active ? p.toggle() : p.playQueue([{ id: s.id, title: s.title, artist: s.artist_name, artistSlug: s.artist_slug, releaseId: s.release_id, releaseSlug: s.slug, releaseTitle: s.release_title, art: s.art }]);
        return (
          <li key={s.id} className={`track song-row ${active ? "active" : ""}`}>
            <button className="tbtn" onClick={click} aria-label={`${active && p.playing ? "Pause" : "Play"} ${s.title}`}>{active && p.playing ? <Pause size={14} /> : <Play size={14} />}</button>
            <div className="row" style={{ gap: 12, flexWrap: "nowrap", minWidth: 0 }}>
              <img src={s.art} alt="" width={40} height={40} style={{ borderRadius: 4, flex: "none" }} />
              <div style={{ minWidth: 0 }}>
                <div className="ttl" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.title}</div>
                <div className="small muted" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><Link href={`/artist/${s.artist_slug}`}>{s.artist_name}</Link> · <Link href={`/release/${s.slug}`}>{s.release_title}</Link></div>
              </div>
            </div>
            <span className="small muted num hide-s">{duration(s.duration_sec)}</span>
            <span>{s.track_price_cents ? <TrackBuy line={{ releaseId: s.release_id, trackId: s.id, title: s.title, artist: s.artist_name, art: s.art, label: "Single track · MP3 + WAV", priceCents: s.track_price_cents, releaseSlug: s.slug }} /> : <Link href={`/release/${s.slug}`} className="btn btn-ghost btn-xs">View</Link>}</span>
          </li>
        );
      })}
    </ol>
  );
}
