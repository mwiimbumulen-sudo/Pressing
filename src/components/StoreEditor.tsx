"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";
import { COUNTRIES } from "@/lib/countries";
import { Verified } from "./icons";

type A = {
  id: string; name: string; slug: string; tagline: string; bio: string; statement: string; location: string; accent: string; featured_release_id: string;
  socials: Record<string, string>; genres: string[]; country: string; website: string; verification: string; payoutLabel: string | null;
};
const ACCENTS = ["#e0b45a", "#d96d55", "#4fb39a", "#8fa3c9", "#e39a3b", "#9bb36b", "#c9a27a", "#e8e2d4", "#ff5b2e", "#7fb5e6"];

export default function StoreEditor({ artist, portrait, banner, releases, genres }: { artist: A; portrait: string; banner: string; releases: { id: string; title: string }[]; genres: string[] }) {
  const [a, setA] = useState(artist);
  const [files, setFiles] = useState<{ portrait?: File; cover?: File }>({});
  const [payout, setPayout] = useState({ method: "mobile_money", provider: "", account: "" });
  const [verify, setVerify] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const router = useRouter();
  const set = (k: keyof A, v: any) => setA({ ...a, [k]: v });
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const fd = new FormData();
    fd.set("data", JSON.stringify({ ...a, payout: payout.account ? payout : undefined, requestVerification: verify }));
    if (files.portrait) fd.set("portrait", files.portrait);
    if (files.cover) fd.set("cover", files.cover);
    const r = await fetch("/api/dashboard/store", { method: "POST", body: fd });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(j.error); return; }
    setA({ ...a, slug: j.slug }); setFiles({}); setPayout({ ...payout, account: "" }); toast("Storefront updated"); router.refresh();
  };
  const p = files.portrait ? URL.createObjectURL(files.portrait) : portrait;
  const b = files.cover ? URL.createObjectURL(files.cover) : banner;

  return (
    <form onSubmit={save} className="dash-grid" style={{ gridTemplateColumns: "1fr 360px", marginTop: 0, alignItems: "start" }}>
      <div className="stack" style={{ gap: 12 }}>
        <section className="panel stack" style={{ padding: "clamp(20px, 3vw, 32px)" }}>
          <h2>Identity</h2>
          <div className="grid-2">
            <div className="field"><label>Artist name</label><input className="input" value={a.name} onChange={(e) => set("name", e.target.value)} required /></div>
            <div className="field"><label>Store URL</label>
              <div className="row" style={{ gap: 0, flexWrap: "nowrap" }}><span className="small muted" style={{ paddingRight: 6 }}>/artist/</span><input className="input" value={a.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} required /></div>
            </div>
          </div>
          <div className="grid-2">
            <div className="field"><label>Country</label><select className="select" value={a.country} onChange={(e) => set("country", e.target.value)}><option value="">—</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
            <div className="field"><label>City / location</label><input className="input" value={a.location} onChange={(e) => set("location", e.target.value)} placeholder="Lusaka, Zambia" /></div>
          </div>
          <div className="field"><label>Genres <span className="muted">(up to three)</span></label>
            <div className="row" style={{ gap: 8 }}>{genres.map((g) => <button type="button" key={g} className={`chip ${a.genres.includes(g) ? "on" : ""}`} onClick={() => set("genres", a.genres.includes(g) ? a.genres.filter((x) => x !== g) : [...a.genres, g].slice(0, 3))}>{g}</button>)}</div>
          </div>
          <div className="field"><label>Accent colour</label>
            <div className="swatches">
              {ACCENTS.map((c) => <button type="button" key={c} className={`swatch ${a.accent === c ? "on" : ""}`} style={{ background: c }} onClick={() => set("accent", c)} aria-label={`Accent ${c}`} />)}
              <input type="color" value={a.accent} onChange={(e) => set("accent", e.target.value)} aria-label="Custom accent colour" style={{ width: 40, height: 40, border: 0, background: "none" }} />
            </div>
          </div>
        </section>

        <section className="panel stack" style={{ padding: "clamp(20px, 3vw, 32px)" }}>
          <h2>Story</h2>
          <div className="field"><label>Tagline</label><input className="input" value={a.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={120} placeholder="One line about your sound" /></div>
          <div className="field"><label>Biography</label><textarea className="textarea" value={a.bio} onChange={(e) => set("bio", e.target.value)} style={{ minHeight: 160 }} /></div>
          <div className="field"><label>Artist statement</label><textarea className="textarea" value={a.statement} onChange={(e) => set("statement", e.target.value)} placeholder="Why should fans buy direct? Speak to them." /><span className="hint">Shown as a pull-quote on your storefront.</span></div>
          <div className="field"><label>Featured release</label>
            <select className="select" value={a.featured_release_id} onChange={(e) => set("featured_release_id", e.target.value)}>
              <option value="">Latest release</option>{releases.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </div>
        </section>

        <section className="panel stack" style={{ padding: "clamp(20px, 3vw, 32px)" }}>
          <h2>Links</h2>
          <div className="field"><label>Website</label><input className="input" value={a.website} onChange={(e) => set("website", e.target.value.replace(/^https?:\/\//, ""))} placeholder="yourname.com" /></div>
          <div className="grid-2">
            {["instagram", "x", "youtube", "tiktok"].map((s) => (
              <div className="field" key={s}><label>{s === "x" ? "X (Twitter)" : s === "tiktok" ? "TikTok" : s[0].toUpperCase() + s.slice(1)}</label>
                <input className="input" value={a.socials[s] ?? ""} placeholder="@handle" onChange={(e) => set("socials", { ...a.socials, [s]: e.target.value.replace(/^@/, "") })} /></div>
            ))}
          </div>
        </section>

        <section className="panel stack" id="payouts" style={{ padding: "clamp(20px, 3vw, 32px)", scrollMarginTop: 24 }}>
          <h2>Getting paid</h2>
          <p className="small muted" style={{ margin: 0 }}>Current: <strong style={{ color: "var(--ink)" }}>{a.payoutLabel ?? "No payout method yet"}</strong>. Enter new details to replace it — we keep only the last four digits.</p>
          <div className="grid-2">
            <div className="field"><label>Method</label><select className="select" value={payout.method} onChange={(e) => setPayout({ ...payout, method: e.target.value })}><option value="mobile_money">Mobile money</option><option value="bank">Bank transfer</option></select></div>
            <div className="field"><label>{payout.method === "bank" ? "Bank" : "Network"}</label><input className="input" value={payout.provider} onChange={(e) => setPayout({ ...payout, provider: e.target.value })} placeholder={payout.method === "bank" ? "Zanaco" : "MTN MoMo"} /></div>
          </div>
          <div className="field"><label>{payout.method === "bank" ? "Account number" : "Mobile number"}</label><input className="input" inputMode="numeric" value={payout.account} onChange={(e) => setPayout({ ...payout, account: e.target.value })} /></div>
        </section>

        <section className="panel stack" style={{ padding: "clamp(20px, 3vw, 32px)" }}>
          <h2>Verification</h2>
          {a.verification === "verified" ? <p className="verified" style={{ margin: 0 }}><Verified /> You're verified. Your releases go live as soon as you publish.</p>
            : a.verification === "requested" ? <p className="small muted" style={{ margin: 0 }}>Verification requested — our team is reviewing your profile.</p>
            : <label className="check"><input type="checkbox" checked={verify} onChange={(e) => setVerify(e.target.checked)} /> Request verification. Verified artists get a badge and skip release review.</label>}
        </section>

        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn btn-primary btn-lg" style={{ justifySelf: "start" }} disabled={busy}>{busy ? "Saving…" : "Save storefront"}</button>
      </div>

      <aside className="panel" style={{ position: "sticky", top: 24, padding: 0, overflow: "hidden", ["--accent" as any]: a.accent }}>
        <div style={{ position: "relative", height: 170 }}>
          <img src={b} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <label className="btn btn-ghost btn-xs" style={{ position: "absolute", right: 10, top: 10, background: "rgba(0,0,0,.5)" }}>Cover image<input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && setFiles({ ...files, cover: e.target.files[0] })} /></label>
        </div>
        <div style={{ padding: 20, marginTop: -60, position: "relative" }}>
          <div className="portrait" style={{ width: 96 }}><img src={p} alt="" /></div>
          <label className="small link muted" style={{ cursor: "pointer", display: "inline-block", marginTop: 8 }}>Change profile photo<input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && setFiles({ ...files, portrait: e.target.files[0] })} /></label>
          <div className="display d-m" style={{ marginTop: 12 }}>{a.name}</div>
          <div className="small muted">{a.location}</div>
          <p className="small" style={{ color: "var(--ink-2)" }}>{a.tagline}</p>
          <div className="btn btn-sm" style={{ background: "var(--accent)", color: "#111", marginTop: 8 }}>Support {a.name.split(" ")[0]}</div>
        </div>
      </aside>
    </form>
  );
}
