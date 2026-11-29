"use client";
import { useEffect, useState } from "react";
import { COUNTRIES } from "@/lib/countries";
import { Check, Upload } from "./icons";

type Init = { name: string; slug: string; country: string; genres: string[]; tagline: string; bio: string; statement: string; website: string; socials: Record<string, string>; accent: string };
const STEPS = ["Identity", "Photos", "Your story", "Links", "Getting paid", "Verification"];
const ACCENTS = ["#e0b45a", "#d96d55", "#4fb39a", "#8fa3c9", "#e39a3b", "#9bb36b", "#c58ab0", "#3fa7c4", "#e8e2d4", "#ff5b2e"];

export default function Onboarding({ initial, genres, portrait, banner }: { initial: Init; genres: string[]; portrait: string; banner: string }) {
  const [step, setStep] = useState(0);
  const [d, setD] = useState(initial);
  const [files, setFiles] = useState<{ portrait?: File; cover?: File }>({});
  const [payout, setPayout] = useState({ method: "mobile_money", provider: "MTN MoMo", account: "" });
  const [verify, setVerify] = useState(true);
  const [slugOk, setSlugOk] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof Init, v: any) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await fetch(`/api/dashboard/store?slug=${encodeURIComponent(d.slug)}`).then((r) => r.json()).catch(() => null);
      setSlugOk(r ? r.available || r.slug === initial.slug : null);
    }, 350);
    return () => clearTimeout(t);
  }, [d.slug, initial.slug]);

  const valid = [!!d.name.trim() && !!d.slug && slugOk !== false && !!d.country && d.genres.length > 0, true, d.bio.trim().length >= 40, true, true, true];
  const hint = ["Add your name, a free store URL, country and at least one genre.", "", "Write at least a couple of sentences — fans read this before they buy.", "", "", ""][step];
  const p = files.portrait ? URL.createObjectURL(files.portrait) : portrait;
  const b = files.cover ? URL.createObjectURL(files.cover) : banner;

  const finish = async () => {
    setBusy(true); setErr(null);
    const fd = new FormData();
    fd.set("data", JSON.stringify({ ...d, location: `${COUNTRIES.find(([c]) => c === d.country)?.[1] ?? ""}`, payout: payout.account ? payout : undefined, requestVerification: verify, completeOnboarding: true }));
    if (files.portrait) fd.set("portrait", files.portrait);
    if (files.cover) fd.set("cover", files.cover);
    const r = await fetch("/api/dashboard/store", { method: "POST", body: fd });
    const j = await r.json();
    if (!r.ok) { setErr(j.error); setBusy(false); return; }
    window.location.href = "/dashboard?welcome=1";
  };

  return (
    <div className="wrap onboard" style={{ ["--accent" as any]: d.accent }}>
      <div className="onboard-main">
        <span className="eyebrow"><span className="dot" />Step {step + 1} of {STEPS.length} · {STEPS[step]}</span>
        <div className="onboard-progress" aria-hidden="true"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>

        {step === 0 && (
          <div className="stack">
            <h1 className="display d-l">Let's build your store.</h1>
            <p className="muted" style={{ marginTop: -6 }}>This is how fans will find you. You can change any of it later.</p>
            <div className="field"><label htmlFor="n">Artist or band name</label><input id="n" className="input" value={d.name} onChange={(e) => set("name", e.target.value)} /></div>
            <div className="field"><label htmlFor="s">Store URL</label>
              <div className="input row" style={{ gap: 0, flexWrap: "nowrap", padding: 0 }}>
                <span className="muted" style={{ padding: "0 4px 0 16px", whiteSpace: "nowrap" }}>pressing/artist/</span>
                <input id="s" value={d.slug} onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} style={{ flex: 1, minWidth: 0, background: "none", border: 0, outline: 0, height: "100%" }} />
                <span className="small" style={{ padding: "0 14px", color: slugOk ? "var(--good)" : slugOk === false ? "#ff8a70" : "var(--muted)", whiteSpace: "nowrap" }}>{slugOk ? "Available" : slugOk === false ? "Taken" : "…"}</span>
              </div>
            </div>
            <div className="field"><label htmlFor="c">Country</label>
              <select id="c" className="select" value={d.country} onChange={(e) => set("country", e.target.value)}><option value="">Choose…</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
            </div>
            <div className="field"><label>Genres <span className="muted">(up to three)</span></label>
              <div className="row" style={{ gap: 8 }}>{genres.map((g) => <button type="button" key={g} className={`chip ${d.genres.includes(g) ? "on" : ""}`} aria-pressed={d.genres.includes(g)} onClick={() => set("genres", d.genres.includes(g) ? d.genres.filter((x) => x !== g) : [...d.genres, g].slice(0, 3))}>{g}</button>)}</div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="stack">
            <h1 className="display d-l">Show them who you are.</h1>
            <p className="muted" style={{ marginTop: -6 }}>A portrait and a wide cover image. No photos yet? Skip — we'll design a placeholder in your colour.</p>
            <div className="grid-2">
              <label className="dropzone"><Upload /><strong>{files.portrait?.name ?? "Profile photo"}</strong><span className="hint">Portrait, 4:5, JPG/PNG/WebP</span>
                <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && setFiles({ ...files, portrait: e.target.files[0] })} /></label>
              <label className="dropzone"><Upload /><strong>{files.cover?.name ?? "Cover image"}</strong><span className="hint">Wide, 2:1, at least 1600px</span>
                <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && setFiles({ ...files, cover: e.target.files[0] })} /></label>
            </div>
            <div className="field"><label>Accent colour</label>
              <div className="swatches">{ACCENTS.map((c) => <button type="button" key={c} className={`swatch ${d.accent === c ? "on" : ""}`} style={{ background: c }} onClick={() => set("accent", c)} aria-label={`Accent ${c}`} />)}</div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <h1 className="display d-l">Tell your story.</h1>
            <div className="field"><label htmlFor="tl">Tagline</label><input id="tl" className="input" maxLength={120} value={d.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="One line about your sound" /></div>
            <div className="field"><label htmlFor="bio">Biography</label><textarea id="bio" className="textarea" style={{ minHeight: 170 }} value={d.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Where are you from? How do you make your music? What should a new listener know?" />
              <span className="hint">{d.bio.trim().length}/40 characters minimum</span></div>
            <div className="field"><label htmlFor="st">A note to your fans <span className="muted">(optional)</span></label><textarea id="st" className="textarea" value={d.statement} onChange={(e) => set("statement", e.target.value)} placeholder="Why does buying direct matter to you?" /></div>
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <h1 className="display d-l">Where else can fans find you?</h1>
            <div className="field"><label htmlFor="w">Website</label><input id="w" className="input" value={d.website} onChange={(e) => set("website", e.target.value)} placeholder="yourname.com" /></div>
            <div className="grid-2">
              {["instagram", "x", "youtube", "tiktok"].map((s) => (
                <div className="field" key={s}><label>{s === "x" ? "X (Twitter)" : s === "tiktok" ? "TikTok" : s[0].toUpperCase() + s.slice(1)}</label>
                  <input className="input" value={d.socials[s] ?? ""} placeholder="@handle" onChange={(e) => set("socials", { ...d.socials, [s]: e.target.value.replace(/^@/, "") })} /></div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="stack">
            <h1 className="display d-l">How do you want to get paid?</h1>
            <p className="muted" style={{ marginTop: -6 }}>You keep 90% of every sale. Earnings become available to withdraw after a short holding period that covers refunds.</p>
            <div className="seg">
              {[["mobile_money", "Mobile money", "MTN, Airtel, Zamtel, M-Pesa"], ["bank", "Bank transfer", "Local or international account"]].map(([v, t, s]) => (
                <label key={v}><input type="radio" name="pm" checked={payout.method === v} onChange={() => setPayout({ ...payout, method: v, provider: v === "bank" ? "" : "MTN MoMo" })} /><b>{t}</b><span>{s}</span></label>
              ))}
            </div>
            <div className="grid-2">
              <div className="field"><label>{payout.method === "bank" ? "Bank name" : "Network"}</label>
                {payout.method === "bank" ? <input className="input" value={payout.provider} onChange={(e) => setPayout({ ...payout, provider: e.target.value })} placeholder="e.g. Zanaco" />
                  : <select className="select" value={payout.provider} onChange={(e) => setPayout({ ...payout, provider: e.target.value })}>{["MTN MoMo", "Airtel Money", "Zamtel Kwacha", "M-Pesa"].map((n) => <option key={n}>{n}</option>)}</select>}
              </div>
              <div className="field"><label>{payout.method === "bank" ? "Account number" : "Mobile number"}</label><input className="input" inputMode="numeric" value={payout.account} onChange={(e) => setPayout({ ...payout, account: e.target.value })} placeholder={payout.method === "bank" ? "0123456789" : "+260 97 123 4567"} /></div>
            </div>
            <p className="notice small"><strong>Simulated in this build:</strong> payout requests and balances are real records, but no money is transferred until a payout provider (e.g. Flutterwave or Stripe Connect) is connected. We only store the last four digits here.</p>
          </div>
        )}

        {step === 5 && (
          <div className="stack">
            <h1 className="display d-l">Get verified.</h1>
            <p className="muted" style={{ marginTop: -6 }}>Verified artists get a badge and their releases go live immediately. Until then, each new release is reviewed by our team, usually within a day.</p>
            <label className="check" style={{ fontSize: 15 }}><input type="checkbox" checked={verify} onChange={(e) => setVerify(e.target.checked)} /> <span>Request verification for <strong>{d.name}</strong>. We may contact you through your links to confirm it's really you.</span></label>
            {err && <p className="error" role="alert">{err}</p>}
          </div>
        )}

        <div className="row" style={{ justifyContent: "space-between", marginTop: 36 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>Back</button>
          <div className="row">
            {!valid[step] && <span className="small muted hide-s">{hint}</span>}
            {step < STEPS.length - 1
              ? <button className="btn btn-primary" disabled={!valid[step]} onClick={() => setStep(step + 1)}>{step === 1 && !files.portrait && !files.cover ? "Skip for now" : "Continue"}</button>
              : <button className="btn btn-signal" disabled={busy} onClick={finish}>{busy ? "Opening your store…" : <><Check size={18} /> Open my store</>}</button>}
          </div>
        </div>
      </div>

      <aside className="onboard-preview" aria-label="Storefront preview">
        <div className="meta" style={{ marginBottom: 10 }}>Live preview</div>
        <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ height: 150, position: "relative" }}><img src={b} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></div>
          <div style={{ padding: 20, marginTop: -64, position: "relative" }}>
            <div className="portrait" style={{ width: 96 }}><img src={p} alt="" /></div>
            <div className="display d-m" style={{ marginTop: 14 }}>{d.name || "Your name"}</div>
            <div className="small muted">{[COUNTRIES.find(([c]) => c === d.country)?.[1], d.genres.join(" · ")].filter(Boolean).join(" — ")}</div>
            <p className="small" style={{ color: "var(--ink-2)" }}>{d.tagline || "Your tagline appears here."}</p>
            <div className="btn btn-sm" style={{ background: "var(--accent)", color: "#111" }}>Support {d.name.split(" ")[0] || "the artist"}</div>
            <div className="small muted" style={{ marginTop: 14 }}>pressing/artist/{d.slug}</div>
          </div>
        </div>
      </aside>
    </div>
  );
}
