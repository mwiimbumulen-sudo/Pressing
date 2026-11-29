"use client";
import { useMemo, useRef, useState } from "react";
import { coverSvg } from "@/lib/art";
import { money } from "@/lib/format";
import { Close, Pause, Play, Upload } from "./icons";
import Breakdown from "./Breakdown";

type Track = { title: string; bonus: boolean; file?: File; preview?: File };
type Ed = { code: "standard" | "deluxe" | "exclusive"; name: string; enabled: boolean; price: string; formats: string[]; pwyw: boolean; limit: string; includes: string };

const STEPS = ["Details", "Artwork", "Tracks", "Pricing", "Preview & publish"];
const STYLES = ["sun", "arch", "type", "grid", "wave", "rings", "split"];
const PALETTES = [
  { bg: "#1a120a", fg: "#e0b45a", ink: "#f3e2bd" }, { bg: "#d96d55", fg: "#2a0f0b", ink: "#fbe5dc" }, { bg: "#0b1f1a", fg: "#4fb39a", ink: "#f0c64b" },
  { bg: "#ece3d6", fg: "#7d5a3c", ink: "#2b2119" }, { bg: "#0c1018", fg: "#8fa3c9", ink: "#e9eefb" }, { bg: "#151515", fg: "#e8e2d4", ink: "#c23b2a" },
];
const svgUrl = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;

export default function UploadWizard({ artistName, genres, verified, commissionBps }: { artistName: string; genres: string[]; verified: boolean; commissionBps: number }) {
  const [free, setFree] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urls = useMemo(() => new Map<File, string>(), []);
  const urlFor = (f: File) => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f)!; };
  const play = (i: number) => {
    const t = tracks[i];
    if (!t?.file) return;
    if (!audioRef.current) { audioRef.current = new Audio(); audioRef.current.onended = () => setPlaying(null); }
    const a = audioRef.current;
    if (playing === i) { a.pause(); setPlaying(null); return; }
    a.src = urlFor(t.preview ?? t.file); a.currentTime = 0; a.play().catch(() => {}); setPlaying(i);
  };
  const [step, setStep] = useState(0);
  const [d, setD] = useState({ title: "", type: "album", genre: "", date: new Date().toISOString().slice(0, 10), description: "", credits: "", exclusive: false, trackPrice: "1.29" });
  const [art, setArt] = useState({ style: "sun", ...PALETTES[0] });
  const [artFile, setArtFile] = useState<File | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [extras, setExtras] = useState<File[]>([]);
  const [eds, setEds] = useState<Ed[]>([
    { code: "standard", name: "Standard Edition", enabled: true, price: "9", formats: ["mp3"], pwyw: true, limit: "", includes: "MP3 320kbps download\nStream in your library\nDirect artist support" },
    { code: "deluxe", name: "Deluxe Edition", enabled: true, price: "15", formats: ["mp3", "wav", "flac"], pwyw: false, limit: "", includes: "Lossless WAV + FLAC + MP3\nBonus tracks\nDigital booklet" },
    { code: "exclusive", name: "Exclusive Edition", enabled: false, price: "35", formats: ["mp3", "wav", "flac"], pwyw: false, limit: "300", includes: "Everything in Deluxe\nInstrumentals\nBehind-the-scenes film\nExclusive artwork" },
  ]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ slug: string; status: string; review: boolean } | null>(null);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => (artFile ? URL.createObjectURL(artFile) : svgUrl(coverSvg(art, d.title || "Untitled", artistName, d.title + art.style))), [art, artFile, d.title, artistName]);
  const set = (k: keyof typeof d, v: any) => setD((x) => ({ ...x, [k]: v }));
  const addFiles = (files: FileList | File[]) => {
    const audio = Array.from(files).filter((f) => /\.(wav|flac|mp3|aiff?|m4a)$/i.test(f.name));
    setTracks((t) => [...t, ...audio.map((f) => ({ title: f.name.replace(/\.[^.]+$/, "").replace(/^\d+[\s._-]*/, "").replace(/[_]+/g, " "), bonus: false, file: f }))]);
  };
  const cents = (s: string) => Math.round(parseFloat(s || "0") * 100);

  const valid = [
    !!d.title.trim() && !!d.genre,
    true,
    tracks.length > 0 && tracks.every((t) => t.title.trim() && t.file),
    free || (eds.some((e) => e.enabled) && eds.every((e) => !e.enabled || cents(e.price) >= 0)),
    true,
  ];
  const problem = ["Add a title and genre.", "", tracks.length ? "Every track needs a title and an audio file." : "Add at least one track.", "Turn on at least one edition.", ""][step];

  const submit = async (status: "draft" | "published") => {
    setBusy(true); setErr(null);
    const fd = new FormData();
    fd.set("data", JSON.stringify({
      ...d, status, trackPrice: cents(d.trackPrice), art,
      tracks: tracks.map((t) => ({ title: t.title, bonus: t.bonus })),
      editions: (free ? [{ ...eds[0], name: "Free Download", price: "0", pwyw: true, formats: ["mp3", "wav"], includes: "Free MP3 + WAV download\nPay what you want — optional" }] : eds).map((e) => ({ code: e.code, name: e.name, enabled: e.enabled || free, price_cents: cents(e.price), formats: e.formats, pwyw: e.pwyw, limit: e.limit ? parseInt(e.limit) : null, includes: e.includes.split("\n") })),
    }));
    if (artFile) fd.set("artwork", artFile);
    tracks.forEach((t, i) => { fd.set(`track_${i}`, t.file!); if (t.preview) fd.set(`preview_${i}`, t.preview); });
    audioRef.current?.pause();
    extras.forEach((f) => fd.append("extras", f));
    const r = await fetch("/api/dashboard/releases", { method: "POST", body: fd });
    const j = await r.json().catch(() => ({ error: "Upload failed." }));
    setBusy(false);
    if (!r.ok) { setErr(j.error); return; }
    setDone({ slug: j.slug, status, review: !!j.review });
  };

  if (done)
    return (
      <div className="panel" style={{ padding: 48, textAlign: "center" }}>
        <img src={preview} alt="" width={200} height={200} style={{ margin: "0 auto 28px", borderRadius: 6 }} />
        <h2 className="display d-l" style={{ fontWeight: 400 }}>{done.status !== "published" ? "Saved as a draft." : done.review ? "Submitted for review." : "It's live."}</h2>
        <p className="muted">{done.status !== "published" ? "Publish it from Music whenever you're ready." : done.review ? "Our team reviews releases from artists who aren't verified yet — usually within a day. You'll see it go live in Music." : "Your release is on your storefront and ready to sell. Share the link with your fans."}</p>
        <div className="row" style={{ justifyContent: "center", marginTop: 20 }}>
          {done.status === "published" && !done.review && <a className="btn btn-primary" href={`/release/${done.slug}`}>View release page</a>}
          <a className="btn btn-ghost" href="/dashboard/releases">Back to Music</a>
        </div>
      </div>
    );

  return (
    <div>
      <div className="wizard-steps" role="tablist">
        {STEPS.map((s, i) => (
          <button key={s} role="tab" aria-selected={step === i} className={`${step === i ? "on" : ""} ${i < step && valid[i] ? "done" : ""}`} onClick={() => i <= step || valid.slice(0, i).every(Boolean) ? setStep(i) : null}>
            <span className="meta" style={{ display: "block" }}>Step {i + 1}</span>{s}
          </button>
        ))}
      </div>

      <div className="dash-grid" style={{ gridTemplateColumns: "1fr 300px", marginTop: 0, alignItems: "start" }}>
        <div className="panel" style={{ padding: "clamp(20px, 3vw, 36px)" }}>
          {step === 0 && (
            <div className="stack">
              <div className="field"><label htmlFor="t">Title</label><input id="t" className="input" value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Hymns for the Hour" /></div>
              <div className="grid-2">
                <div className="field"><label htmlFor="ty">Release type</label><select id="ty" className="select" value={d.type} onChange={(e) => set("type", e.target.value)}><option value="album">Album</option><option value="ep">EP</option><option value="single">Single</option><option value="instrumental">Instrumental project</option></select></div>
                <div className="field"><label htmlFor="g">Genre</label><select id="g" className="select" value={d.genre} onChange={(e) => set("genre", e.target.value)}><option value="">Choose…</option>{genres.map((g) => <option key={g}>{g}</option>)}</select></div>
              </div>
              <div className="field"><label htmlFor="dt">Release date</label><input id="dt" type="date" className="input" value={d.date} onChange={(e) => set("date", e.target.value)} /></div>
              <div className="field"><label htmlFor="ds">Description</label><textarea id="ds" className="textarea" value={d.description} onChange={(e) => set("description", e.target.value)} placeholder="Tell fans the story behind the record. Where was it made? What does it mean to you?" /><span className="hint">This is the first thing fans read. Two or three sentences is perfect.</span></div>
              <div className="field"><label htmlFor="cr">Credits <span className="muted">(optional)</span></label><input id="cr" className="input" value={d.credits} onChange={(e) => set("credits", e.target.value)} placeholder="Produced by…, mixed by…" /></div>
              <label className="check"><input type="checkbox" checked={d.exclusive} onChange={(e) => set("exclusive", e.target.checked)} /> <span><strong>Only on Pressing</strong> — this release isn't on streaming services. We'll badge it as exclusive.</span></label>
            </div>
          )}

          {step === 1 && (
            <div className="stack" style={{ gap: 24 }}>
              <div className={`dropzone ${over ? "over" : ""}`} onClick={() => document.getElementById("artin")?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && /image\//.test(f.type)) setArtFile(f); }}>
                <Upload /><strong>{artFile ? artFile.name : "Upload your artwork"}</strong><span className="hint">Square JPG, PNG or WebP, at least 3000×3000px recommended</span>
                <input id="artin" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && setArtFile(e.target.files[0])} />
              </div>
              {artFile && <button className="small link muted" onClick={() => setArtFile(null)} style={{ justifySelf: "start" }}>Remove and use a generated cover instead</button>}
              {!artFile && (
                <>
                  <div><div className="label" style={{ marginBottom: 10 }}>No artwork yet? Generate a cover</div>
                    <div className="style-pick">{STYLES.map((s) => (
                      <button key={s} className={art.style === s ? "on" : ""} onClick={() => setArt({ ...art, style: s })} aria-label={`${s} style`}>
                        <img src={svgUrl(coverSvg({ ...art, style: s }, d.title || "Untitled", artistName, s))} alt="" />
                      </button>))}
                    </div>
                  </div>
                  <div><div className="label" style={{ marginBottom: 10 }}>Palette</div>
                    <div className="swatches">{PALETTES.map((p, i) => (
                      <button key={i} className={`swatch ${art.bg === p.bg ? "on" : ""}`} style={{ background: `linear-gradient(135deg, ${p.bg} 50%, ${p.fg} 50%)` }} onClick={() => setArt({ ...art, ...p })} aria-label={`Palette ${i + 1}`} />))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="stack" style={{ gap: 20 }}>
              <div className={`dropzone ${over ? "over" : ""}`} onClick={() => fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }}>
                <Upload /><strong>Drop your masters here</strong><span className="hint">WAV, FLAC or AIFF recommended — we create MP3, WAV and FLAC downloads and a 30-second preview for each track automatically.</span>
                <input ref={fileRef} type="file" accept=".wav,.flac,.mp3,.aif,.aiff,.m4a,audio/*" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
              </div>
              {tracks.length > 0 && (
                <div>
                  {tracks.map((t, i) => (
                    <div className="upload-track" key={i}>
                      <span className="meta">{String(i + 1).padStart(2, "0")}</span>
                      <input className="input" style={{ height: 42 }} value={t.title} aria-label={`Track ${i + 1} title`} onChange={(e) => setTracks(tracks.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                      <div className="file-col row" style={{ gap: 10, flexWrap: "nowrap", minWidth: 0 }}>
                        <button type="button" className="icon-btn" onClick={() => play(i)} aria-label={playing === i ? "Pause" : `Listen to ${t.title}`} style={{ width: 34, height: 34, border: "1px solid var(--line-2)" }}>{playing === i ? <Pause size={12} /> : <Play size={12} />}</button>
                        <span className="small muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{t.file?.name}</span>
                        <label className="small link muted" style={{ whiteSpace: "nowrap", cursor: "pointer" }} title="Optional: upload your own 30-second MP3 preview. Otherwise we cut one automatically.">{t.preview ? "✓ Custom preview" : "Preview clip"}
                          <input type="file" hidden accept=".mp3,audio/mpeg" onChange={(e) => e.target.files?.[0] && setTracks(tracks.map((x, j) => (j === i ? { ...x, preview: e.target.files![0] } : x)))} /></label>
                        <label className="check small" style={{ whiteSpace: "nowrap" }}><input type="checkbox" checked={t.bonus} onChange={(e) => setTracks(tracks.map((x, j) => (j === i ? { ...x, bonus: e.target.checked } : x)))} /> Bonus</label>
                      </div>
                      <div className="row" style={{ gap: 0, flexWrap: "nowrap" }}>
                        <button className="icon-btn" disabled={i === 0} onClick={() => { const c = [...tracks]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; setTracks(c); }} aria-label="Move up">↑</button>
                        <button className="icon-btn" onClick={() => setTracks(tracks.filter((_, j) => j !== i))} aria-label="Remove track"><Close size={16} /></button>
                      </div>
                    </div>
                  ))}
                  <p className="hint" style={{ marginTop: 12 }}>Bonus tracks are only included in Deluxe and Exclusive editions. Fans hear a 30-second preview before buying — we cut one from the middle of each track, or upload your own.</p>
                </div>
              )}
              {tracks.length > 1 && (
                <div className="field" style={{ maxWidth: 260 }}><label htmlFor="tp">Price per individual track (USD)</label><input id="tp" className="input" inputMode="decimal" value={d.trackPrice} onChange={(e) => set("trackPrice", e.target.value)} /><span className="hint">Leave empty to sell the full release only.</span></div>
              )}
              <div className="field"><label>Bonus files <span className="muted">(booklet PDF, video, stems…)</span></label>
                <input type="file" multiple onChange={(e) => setExtras(Array.from(e.target.files ?? []))} className="small" />
                {extras.length > 0 && <span className="hint">{extras.length} file(s) — included with Deluxe and Exclusive editions</span>}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="stack" style={{ gap: 14 }}>
              <div className="seg">
                <label><input type="radio" name="pricing" checked={!free} onChange={() => setFree(false)} /><b>Paid release</b><span>Sell one or more editions at your price</span></label>
                <label><input type="radio" name="pricing" checked={free} onChange={() => setFree(true)} /><b>Free release</b><span>Fans download for free, and can tip if they want</span></label>
              </div>
              {free ? (
                <div className="notice">Fans get MP3 + WAV for free in exchange for their email, which joins your mailing list. They can choose to pay what they want — you keep {100 - commissionBps / 100}% of any tip.</div>
              ) : <p className="muted" style={{ margin: 0 }}>Offer one edition or several. Fans choose on your release page. You keep {100 - commissionBps / 100}% of every sale.</p>}
              {!free && eds.map((e, i) => {
                const up = (p: Partial<Ed>) => setEds(eds.map((x, j) => (j === i ? { ...x, ...p } : x)));
                return (
                  <div key={e.code} className="edition" style={{ gridTemplateColumns: "1fr", cursor: "default", opacity: e.enabled ? 1 : 0.6 }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <label className="check" style={{ fontSize: 16, color: "var(--ink)" }}><input type="checkbox" checked={e.enabled} onChange={(ev) => up({ enabled: ev.target.checked })} /> <strong>{e.name}</strong></label>
                      {e.enabled && <span className="small muted">You earn {money(cents(e.price) - Math.round((cents(e.price) * commissionBps) / 10000))} per sale</span>}
                    </div>
                    {e.enabled && (
                      <div className="stack" style={{ gap: 12, marginTop: 8 }}>
                        <div className="grid-2">
                          <div className="field"><label>Price (USD)</label><input className="input" inputMode="decimal" value={e.price} onChange={(ev) => up({ price: ev.target.value.replace(/[^0-9.]/g, "") })} /></div>
                          {e.code === "exclusive" && <div className="field"><label>Limited to (copies)</label><input className="input" inputMode="numeric" value={e.limit} onChange={(ev) => up({ limit: ev.target.value.replace(/\D/g, "") })} placeholder="Unlimited" /></div>}
                        </div>
                        <div className="row" style={{ gap: 16 }}>
                          <span className="label">Formats</span>
                          {["mp3", "wav", "flac"].map((f) => <label key={f} className="check"><input type="checkbox" checked={e.formats.includes(f)} onChange={(ev) => up({ formats: ev.target.checked ? [...e.formats, f] : e.formats.filter((x) => x !== f) })} /> {f.toUpperCase()}</label>)}
                          <label className="check"><input type="checkbox" checked={e.pwyw} onChange={(ev) => up({ pwyw: ev.target.checked })} /> Let fans pay more</label>
                        </div>
                        <div className="field"><label>What's included (one per line)</label><textarea className="textarea" style={{ minHeight: 90 }} value={e.includes} onChange={(ev) => up({ includes: ev.target.value })} /></div>
                        {cents(e.price) > 0 && <Breakdown cents={cents(e.price)} bps={commissionBps} artist="You" />}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {step === 4 && (
            <div className="stack" style={{ gap: 24 }}>
              <div className="notice small">This is how fans will see your release. Play the tracks to check your uploads before you publish.</div>
              <div className="wiz-preview">
                <div className="art"><img src={preview} alt="Artwork preview" /></div>
                <div style={{ minWidth: 0 }}>
                  <div className="small">{artistName}</div>
                  <h2 className="display d-l" style={{ margin: "4px 0 8px", fontWeight: 400 }}>{d.title}</h2>
                  <div className="rel-meta"><span style={{ textTransform: "capitalize" }}>{d.type}</span><span>{d.genre}</span><span>{d.date}</span><span>{tracks.length} {tracks.length === 1 ? "track" : "tracks"}</span></div>
                  {d.exclusive && <span className="tag tag-signal" style={{ marginTop: 10 }}>Only on Pressing</span>}
                  <p className="muted">{d.description || "No description yet — add one in Details."}</p>
                </div>
              </div>
              <ol className="tracklist">
                {tracks.map((t, i) => (
                  <li key={i} className={`track ${playing === i ? "active" : ""}`}>
                    <button className="tbtn" onClick={() => play(i)} aria-label={`Play ${t.title}`}>{playing === i ? <Pause size={14} /> : <Play size={14} />}</button>
                    <div><div className="ttl">{t.title}</div>{t.bonus && <span className="meta" style={{ color: "var(--accent)" }}>Bonus</span>}</div>
                    <span className="small muted">{t.preview ? "custom preview" : "auto preview"}</span><span />
                  </li>
                ))}
              </ol>
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Editions</div>
                {(free ? [{ code: "free", name: "Free Download", price: "0", formats: ["mp3", "wav"], limit: "" }] : eds.filter((e) => e.enabled)).map((e) => (
                  <div key={e.code} className="row" style={{ justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
                    <span>{e.name} <span className="small muted">· {e.formats.join(", ").toUpperCase()}{e.limit && e.code === "exclusive" ? ` · ${e.limit} copies` : ""}</span></span>
                    <strong className="num">{cents(e.price) === 0 ? "Free" : money(cents(e.price))}</strong>
                  </div>
                ))}
              </div>
              {!verified && <p className="small muted">Because your account isn't verified yet, publishing sends this release to our review team first. It appears in the marketplace once approved.</p>}
              {err && <p className="error" role="alert">{err}</p>}
              <div className="row">
                <button className="btn btn-signal btn-lg" disabled={busy} onClick={() => submit("published")}>{busy ? "Uploading & processing audio…" : verified ? "Publish release" : "Submit for review"}</button>
                <button className="btn btn-ghost btn-lg" disabled={busy} onClick={() => submit("draft")}>Save as draft</button>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setStep(0)}>Edit details</button>
              </div>
            </div>
          )}

          {step < 4 && (
            <div className="row" style={{ justifyContent: "space-between", marginTop: 32, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>Back</button>
              <div className="row">{!valid[step] && <span className="small muted">{problem}</span>}<button className="btn btn-primary btn-sm" disabled={!valid[step]} onClick={() => setStep(step + 1)}>Continue</button></div>
            </div>
          )}
        </div>

        <aside className="panel" style={{ position: "sticky", top: 24 }}>
          <div className="meta" style={{ marginBottom: 12 }}>Preview</div>
          <div className="art"><img src={preview} alt="Artwork preview" /></div>
          <div style={{ marginTop: 14 }}><div className="card-title">{d.title || "Untitled"}</div><div className="small muted">{artistName}</div></div>
          <div className="small" style={{ marginTop: 10 }}>{free ? "Free" : `${eds.filter((e) => e.enabled).length > 1 ? "From " : ""}${money(Math.min(...eds.filter((e) => e.enabled).map((e) => cents(e.price)), 99999))}`}</div>
          <div className="small muted" style={{ marginTop: 6 }}>{tracks.length} tracks</div>
        </aside>
      </div>
    </div>
  );
}
