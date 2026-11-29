"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";

type R = { id: string; title: string; description: string; credits: string; release_date: string; status: string; exclusive: boolean; track_price_cents: number | null };
type E = { id: string; name: string; price_cents: number; pay_what_you_want: number; limit_qty: number | null; sold_qty: number };

export default function ReleaseEditor({ release, editions: initial, sales }: { release: R; editions: E[]; sales: number }) {
  const [art, setArt] = useState<File | null>(null);
  const [r, setR] = useState(release);
  const [eds, setEds] = useState(initial.map((e) => ({ ...e, price: (e.price_cents / 100).toFixed(2), limit: e.limit_qty ? String(e.limit_qty) : "" })));
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const save = async (status?: string) => {
    setBusy(true);
    const fd = new FormData();
    fd.set("data", JSON.stringify({ ...r, status: status ?? r.status, editions: eds.map((e) => ({ id: e.id, price_cents: Math.round(parseFloat(e.price) * 100), pwyw: !!e.pay_what_you_want, limit_qty: e.limit ? parseInt(e.limit) : null })) }));
    if (art) fd.set("artwork", art);
    const res = await fetch(`/api/dashboard/releases/${r.id}`, { method: "PATCH", body: fd });
    setBusy(false);
    if (res.ok) {
      const j = await res.json();
      if (status) setR({ ...r, status });
      setArt(null);
      toast(status === "published" ? (j.moderation === "pending" ? "Submitted for review" : "Published — it's live") : status === "unpublished" ? "Unpublished" : "Changes saved");
      router.refresh();
    }
    else toast((await res.json()).error || "Couldn't save");
  };
  return (
    <div className="panel stack" style={{ padding: "clamp(20px, 3vw, 36px)" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className={`status ${r.status}`}>{r.status[0].toUpperCase() + r.status.slice(1)}</span>
        {r.status === "published"
          ? <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => save("unpublished")}>Unpublish</button>
          : <button className="btn btn-signal btn-sm" disabled={busy} onClick={() => save("published")}>Publish now</button>}
      </div>
      <div className="field"><label>Title</label><input className="input" value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} /></div>
      <div className="field"><label>Description</label><textarea className="textarea" value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} /></div>
      <div className="grid-2">
        <div className="field"><label>Release date</label><input type="date" className="input" value={r.release_date} onChange={(e) => setR({ ...r, release_date: e.target.value })} /></div>
        <div className="field"><label>Price per track (USD)</label><input className="input" inputMode="decimal" placeholder="Album only" value={r.track_price_cents ? (r.track_price_cents / 100).toFixed(2) : ""} onChange={(e) => setR({ ...r, track_price_cents: e.target.value ? Math.round(parseFloat(e.target.value) * 100) || null : null })} /></div>
      </div>
      <div className="field"><label>Credits</label><input className="input" value={r.credits} onChange={(e) => setR({ ...r, credits: e.target.value })} /></div>
      <label className="check"><input type="checkbox" checked={r.exclusive} onChange={(e) => setR({ ...r, exclusive: e.target.checked })} /> Only on Pressing (exclusive badge)</label>
      <div>
        <div className="label" style={{ marginBottom: 10 }}>Editions & pricing</div>
        {eds.map((e, i) => (
          <div key={e.id} className="upload-track" style={{ gridTemplateColumns: "1fr 120px 120px auto" }}>
            <div><strong style={{ fontSize: 14.5 }}>{e.name}</strong><div className="small muted">{e.sold_qty} sold</div></div>
            <input className="input" style={{ height: 42 }} aria-label={`${e.name} price`} value={e.price} onChange={(ev) => setEds(eds.map((x, j) => (j === i ? { ...x, price: ev.target.value } : x)))} />
            <input className="input" style={{ height: 42 }} aria-label={`${e.name} limit`} placeholder="No limit" value={e.limit} onChange={(ev) => setEds(eds.map((x, j) => (j === i ? { ...x, limit: ev.target.value.replace(/\D/g, "") } : x)))} />
            <label className="check small"><input type="checkbox" checked={!!e.pay_what_you_want} onChange={(ev) => setEds(eds.map((x, j) => (j === i ? { ...x, pay_what_you_want: ev.target.checked ? 1 : 0 } : x)))} /> PWYW</label>
          </div>
        ))}
      </div>
      <div className="field"><label>Replace artwork</label><input type="file" accept="image/jpeg,image/png,image/webp" className="small" onChange={(e) => setArt(e.target.files?.[0] ?? null)} /></div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <button className="btn btn-primary" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : "Save changes"}</button>
        {sales === 0 && <button className="small link muted" onClick={async () => {
          if (!confirm("Delete this release permanently?")) return;
          const res = await fetch(`/api/dashboard/releases/${r.id}`, { method: "DELETE" });
          if (res.ok) window.location.href = "/dashboard/releases"; else toast((await res.json()).error);
        }}>Delete release</button>}
      </div>
    </div>
  );
}
