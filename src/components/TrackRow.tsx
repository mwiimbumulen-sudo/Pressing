"use client";
import { usePlayer } from "./AppProvider";
import { toQueue, type PlayableRelease } from "./PlayButton";
import { Pause, Play } from "./icons";
import { duration } from "@/lib/format";

/** A tracklist row. Clicking plays from this track (preview, or full when owned). */
export default function TrackRow({ release, track, index, full, extra, bonusLabel }: {
  release: PlayableRelease; track: { id: string; title: string; position?: number; duration_sec?: number; bonus?: number };
  index: number; full?: boolean; extra?: React.ReactNode; bonusLabel?: string;
}) {
  const p = usePlayer();
  const active = p.isCurrent(track.id);
  const playable = !track.bonus || full;
  const click = () => {
    if (!playable) return;
    if (active) return p.toggle();
    const q = toQueue(release, full);
    const i = q.findIndex((t) => t.id === track.id);
    p.playQueue(q, Math.max(0, i));
  };
  return (
    <li className={`track ${active ? "active" : ""}`}>
      <button className="tbtn" onClick={click} disabled={!playable} aria-label={playable ? `${active && p.playing ? "Pause" : "Play"} ${track.title}` : `${track.title} (included with ${bonusLabel ?? "Deluxe"})`}>
        <span className="no no-n">{active && p.playing ? <span className="eq"><i /><i /><i /></span> : String(track.position ?? index + 1).padStart(2, "0")}</span>
        <span className="no-p" style={{ placeItems: "center" }}>{playable ? active && p.playing ? <Pause size={14} /> : <Play size={14} /> : <span className="no">{String(track.position ?? index + 1).padStart(2, "0")}</span>}</span>
      </button>
      <div style={{ minWidth: 0, cursor: playable ? "pointer" : "default" }} onClick={click}>
        <div className="ttl">{track.title}</div>
        {track.bonus ? <span className="meta" style={{ color: "var(--accent)" }}>Bonus · {bonusLabel ?? "Deluxe & Exclusive"}</span> : null}
      </div>
      <span className="small muted num">{track.duration_sec ? duration(track.duration_sec) : ""}</span>
      <span>{extra}</span>
    </li>
  );
}
