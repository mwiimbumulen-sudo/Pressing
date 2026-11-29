"use client";
import Link from "next/link";
import { useState } from "react";
import { usePlayer } from "./AppProvider";
import { Collapse, Mute, Next, Pause, Play, Prev, Volume } from "./icons";
import { duration as fmt } from "@/lib/format";

export default function Player() {
  const p = usePlayer();
  const [full, setFull] = useState(false);
  const t = p.current;
  const pct = p.duration ? (p.time / p.duration) * 100 : 0;
  if (!t) return <div className="player" aria-hidden="true" />;

  const Seek = ({ big }: { big?: boolean }) => (
    <div className="p-bar" style={big ? { display: "grid" } : undefined}>
      <span>{fmt(p.time)}</span>
      <input className="range" type="range" min={0} max={p.duration || 30} step={0.1} value={p.time} style={{ ["--v" as any]: pct + "%" }}
        onChange={(e) => p.seek(Number(e.target.value))} aria-label="Seek" />
      <span>{fmt(p.duration)}</span>
    </div>
  );

  return (
    <>
      <div className="player" role="region" aria-label="Music player">
        <div className="p-progress-m" style={{ width: pct + "%" }} />
        <div className="wrap player-in">
          <button className="p-now" onClick={() => setFull(true)} aria-label="Open full player" style={{ textAlign: "left" }}>
            <div className="art"><img src={t.art} alt="" /></div>
            <div style={{ minWidth: 0 }}>
              <div className="t">{t.title}</div>
              <div className="a">{t.artist}</div>
            </div>
          </button>
          <div className="p-mid">
            <div className="p-ctrls">
              <button className="icon-btn hide-m" onClick={p.prev} aria-label="Previous track"><Prev size={18} /></button>
              <button className="play-btn" onClick={p.toggle} aria-label={p.playing ? "Pause" : "Play"}>{p.playing ? <Pause /> : <Play />}</button>
              <button className="icon-btn hide-m" onClick={p.next} aria-label="Next track"><Next size={18} /></button>
            </div>
            <Seek />
          </div>
          <div className="p-right">
            <span className={`p-badge ${t.full ? "full" : ""}`}>{t.full ? "Owned · full track" : "Preview"}</span>
            <button className="icon-btn" onClick={p.toggleMute} aria-label={p.muted ? "Unmute" : "Mute"}>{p.muted || p.volume === 0 ? <Mute size={18} /> : <Volume size={18} />}</button>
            <input className="range" type="range" min={0} max={1} step={0.01} value={p.muted ? 0 : p.volume} style={{ ["--v" as any]: (p.muted ? 0 : p.volume * 100) + "%" }}
              onChange={(e) => p.setVolume(Number(e.target.value))} aria-label="Volume" />
          </div>
        </div>
      </div>

      <div className={`fullplayer ${full ? "open" : ""}`} role="dialog" aria-label="Now playing" aria-hidden={!full}>
        <div className="bgglow"><img src={t.art} alt="" /></div>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <button className="icon-btn" onClick={() => setFull(false)} aria-label="Close full player"><Collapse /></button>
          <span className={`p-badge ${t.full ? "full" : ""}`}>{t.full ? "Owned" : "30s preview"}</span>
        </div>
        <div className="art"><img src={t.art} alt={`${t.releaseTitle} artwork`} /></div>
        <div style={{ marginTop: "auto" }}>
          <div className="d-s display">{t.title}</div>
          <Link href={`/artist/${t.artistSlug}`} onClick={() => setFull(false)} className="muted">{t.artist}</Link>
          <div style={{ margin: "24px 0 12px" }}><Seek big /></div>
          <div className="row" style={{ justifyContent: "center", gap: 28 }}>
            <button className="icon-btn" onClick={p.prev} aria-label="Previous track"><Prev size={26} /></button>
            <button className="play-btn" onClick={p.toggle} aria-label={p.playing ? "Pause" : "Play"}>{p.playing ? <Pause size={26} /> : <Play size={26} />}</button>
            <button className="icon-btn" onClick={p.next} aria-label="Next track"><Next size={26} /></button>
          </div>
          {!t.full && (
            <Link href={`/release/${t.releaseSlug}`} onClick={() => setFull(false)} className="btn btn-ghost btn-block" style={{ marginTop: 28 }}>
              Own {t.releaseTitle}
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
