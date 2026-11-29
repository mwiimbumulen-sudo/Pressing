"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";

type Opt = { id: string; label: string };

export default function FeaturedForm({ releases, artists, heroReleaseId, spotlightArtistId }: { releases: Opt[]; artists: Opt[]; heroReleaseId: string; spotlightArtistId: string }) {
  const [hero, setHero] = useState(heroReleaseId);
  const [spot, setSpot] = useState(spotlightArtistId);
  const [busy, setBusy] = useState(false);
  const toast = useToast(); const router = useRouter();
  const save = async () => {
    setBusy(true);
    const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "featured.save", value: { heroReleaseId: hero, spotlightArtistId: spot } }) });
    setBusy(false); toast(r.ok ? "Homepage updated" : "Couldn't save"); router.refresh();
  };
  return (
    <div className="panel stack" style={{ gap: 16 }}>
      <h2>Homepage placements</h2>
      <div className="grid-2">
        <div className="field"><label>Hero record</label><select className="select" value={hero} onChange={(e) => setHero(e.target.value)}><option value="">Automatic — best-selling featured release</option>{releases.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
        <div className="field"><label>Artist in focus</label><select className="select" value={spot} onChange={(e) => setSpot(e.target.value)}>{artists.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select></div>
      </div>
      <button className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} onClick={save} disabled={busy}>{busy ? "Saving…" : "Save placements"}</button>
    </div>
  );
}
