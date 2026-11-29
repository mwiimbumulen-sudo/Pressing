"use client";
import { usePlayer, type PlayerTrack } from "./AppProvider";
import { Pause, Play } from "./icons";

export type PlayableRelease = {
  id: string; slug: string; title: string; artist_name: string; artist_slug: string; art: string;
  tracks: { id: string; title: string }[];
};

export function toQueue(r: PlayableRelease, full = false): PlayerTrack[] {
  return r.tracks.map((t) => ({
    id: t.id, title: t.title, artist: r.artist_name, artistSlug: r.artist_slug, releaseId: r.id,
    releaseSlug: r.slug, releaseTitle: r.title, art: r.art, full,
  }));
}

/** Plays (or pauses) a release's previews from the first track. */
export default function PlayButton({ release, size = "md", className = "", label, full }: {
  release: PlayableRelease; size?: "sm" | "md"; className?: string; label?: boolean; full?: boolean;
}) {
  const p = usePlayer();
  const on = p.current?.releaseId === release.id;
  const playing = on && p.playing;
  const click = (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (on) p.toggle(); else p.playQueue(toQueue(release, full));
  };
  if (label)
    return (
      <button className={`btn btn-ghost ${className}`} onClick={click} aria-label={`${playing ? "Pause" : "Play"} ${release.title} preview`}>
        {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Pause" : full ? "Play" : "Play preview"}
      </button>
    );
  return (
    <button className={`play-btn ${size === "sm" ? "sm" : ""} ${className}`} onClick={click} aria-label={`${playing ? "Pause" : "Play"} ${release.title} preview`}>
      {playing ? <Pause size={size === "sm" ? 14 : 18} /> : <Play size={size === "sm" ? 14 : 18} />}
    </button>
  );
}

/** A spinning record that responds to the player. */
export function Vinyl({ releaseId }: { releaseId: string }) {
  const p = usePlayer();
  return <div className={`vinyl ${p.isReleasePlaying(releaseId) ? "playing" : ""}`} aria-hidden="true" />;
}
