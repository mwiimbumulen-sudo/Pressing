// Synthesises original sample music for the demo catalogue with ffmpeg, plus
// booklets (PDF), exclusive artwork (SVG) and studio-session films (MP4).
// Output: DATA_DIR/files/{masters,previews,extras}/…  (private storage)
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { artists, releases, trackId, releaseId } from "./catalog.mjs";
import { coverSvg } from "../src/lib/art.ts";

const run = promisify(execFile);
const DATA = path.resolve(process.env.DATA_DIR || "./storage");
const FILES = path.join(DATA, "files");
const LEN = 45; // seconds of "master" audio per sample track
const PREVIEW = 30;
for (const d of ["masters", "previews", "extras"]) fs.mkdirSync(path.join(FILES, d), { recursive: true });

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PROG = {
  major: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]],
  minor: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]],
};
const KITS = {
  gospel: { pad: 0.16, arp: 0.05, kick: 0.0, hat: 0.0, bass: 0.12, lp: 3200, organ: 1 },
  rnb: { pad: 0.12, arp: 0.06, kick: 0.35, hat: 0.03, bass: 0.18, lp: 2600 },
  afro: { pad: 0.07, arp: 0.11, kick: 0.4, hat: 0.07, bass: 0.17, lp: 6000, shaker: 1 },
  acoustic: { pad: 0.05, arp: 0.17, kick: 0.0, hat: 0.0, bass: 0.08, lp: 5200 },
  electronic: { pad: 0.1, arp: 0.08, kick: 0.5, hat: 0.05, bass: 0.2, lp: 4200 },
  hiphop: { pad: 0.09, arp: 0.07, kick: 0.6, hat: 0.05, bass: 0.18, lp: 3000, swing: 1 },
  soul: { pad: 0.12, arp: 0.08, kick: 0.35, hat: 0.04, bass: 0.18, lp: 4200, organ: 1 },
  strings: { pad: 0.17, arp: 0.07, kick: 0.0, hat: 0.0, bass: 0.1, lp: 3600 },
};

/** Build an aevalsrc expression: pad + arpeggio + bass + drums. */
function expression(a, variant, instrumental) {
  const k = KITS[a.kit];
  const beat = 60 / a.bpm, bar = beat * 4;
  const root = a.root + (variant % 3) * 2 - 2;
  const prog = PROG[a.mode].map((c, i) => (variant % 2 ? PROG[a.mode][(i + 1) % 4] : c));
  const ci = `floor(mod(t,${4 * bar})/${bar})`;
  const sel = (vals) => `if(eq(${ci},0),${vals[0]},if(eq(${ci},1),${vals[1]},if(eq(${ci},2),${vals[2]},${vals[3]})))`;
  const tone = (n) => sel(prog.map((c) => hz(root + c[n]).toFixed(3)));
  const parts = [];
  // Pad: three chord tones, slow tremolo. Organ adds an octave partial.
  for (let n = 0; n < 3; n++) {
    parts.push(`${k.pad}*sin(2*PI*${tone(n)}*t)*(0.75+0.25*sin(2*PI*0.3*t+${n}))`);
    if (k.organ) parts.push(`${(k.pad * 0.35).toFixed(3)}*sin(4*PI*${tone(n)}*t)`);
  }
  // Arpeggio (the "melody"); omitted for instrumental stems.
  if (!instrumental) {
    const step = beat / 2;
    const idx = `mod(floor(t/${step}),3)`;
    const arpF = `if(eq(${idx},0),${tone(0)},if(eq(${idx},1),${tone(1)},${tone(2)}))*2`;
    parts.push(`${k.arp}*sin(2*PI*${arpF}*t)*exp(-mod(t,${step})*9)`);
  }
  parts.push(`${k.bass}*sin(2*PI*${tone(0)}/2*t)*(0.6+0.4*exp(-mod(t,${beat})*4))`);
  if (k.kick) parts.push(`${k.kick}*sin(2*PI*(45+90*exp(-mod(t,${beat})*35))*mod(t,${beat}))*exp(-mod(t,${beat})*9)`);
  if (k.hat) parts.push(`${k.hat}*(2*random(0)-1)*exp(-mod(t+${beat / 2},${beat / (k.shaker ? 4 : 2)})*60)`);
  return parts.join("+");
}

async function makeTrack(rel, i, opts = {}) {
  const id = trackId(rel.slug, i);
  const base = path.join(FILES, "masters", opts.instrumental ? `${id}_inst` : id);
  if (fs.existsSync(base + ".flac") && fs.existsSync(base + ".mp3") && fs.existsSync(base + ".wav")) return;
  const expr = expression(rel.audio, i, opts.instrumental);
  const fade = `afade=t=in:d=1.5,afade=t=out:st=${LEN - 4}:d=4`;
  const af = `lowpass=f=${KITS[rel.audio.kit].lp},aecho=0.8:0.5:60|140:0.25|0.15,${fade},volume=1.4,alimiter=limit=0.9`;
  const src = ["-f", "lavfi", "-i", `aevalsrc='${expr}':s=44100:d=${LEN}`, "-af", af];
  await run("ffmpeg", ["-y", "-loglevel", "error", ...src, "-ac", "1", "-c:a", "pcm_s16le", base + ".wav"], { maxBuffer: 1 << 24 });
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", base + ".wav", "-c:a", "flac", base + ".flac"]);
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", base + ".wav", "-c:a", "libmp3lame", "-b:a", "320k", base + ".mp3"]);
  if (!opts.instrumental) {
    const prev = path.join(FILES, "previews", id + ".mp3");
    await run("ffmpeg", ["-y", "-loglevel", "error", "-ss", "4", "-t", String(PREVIEW), "-i", base + ".wav", "-af", `afade=t=in:d=0.8,afade=t=out:st=${PREVIEW - 3}:d=3`, "-c:a", "libmp3lame", "-b:a", "128k", prev]);
  }
}

/** A tiny, valid, dependency-free PDF (Helvetica, one page per section). */
function pdf(pages) {
  const objs = [];
  const add = (s) => (objs.push(s), objs.length);
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontB = add("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>");
  const pageIds = [];
  const pagesId = objs.length + 1 + pages.length * 2;
  for (const lines of pages) {
    const esc = (s) => s.replace(/[\\()]/g, (c) => "\\" + c).replace(/[^\x20-\x7e]/g, "");
    let y = 760, content = "";
    lines.forEach(([size, text, serif]) => {
      content += `BT /${serif ? "F2" : "F1"} ${size} Tf 60 ${y} Td (${esc(text)}) Tj ET\n`;
      y -= size * 1.6;
    });
    const c = add(`<< /Length ${content.length} >>\nstream\n${content}endstream`);
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${fontB} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  add(`<< /Type /Pages /Kids [${pageIds.map((p) => p + " 0 R").join(" ")}] /Count ${pageIds.length} >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

async function extras(rel) {
  const artist = artists.find((a) => a.slug === rel.artist);
  const rid = releaseId(rel.slug);
  const dir = path.join(FILES, "extras", rid);
  fs.mkdirSync(dir, { recursive: true });
  const wrap = (s, n = 80) => s.match(new RegExp(`.{1,${n}}(\\s|$)`, "g")).map((x) => x.trim());
  if (rel.editions.some((e) => e.kinds.includes("booklet"))) {
    fs.writeFileSync(path.join(dir, "booklet.pdf"), pdf([
      [[11, artist.name.toUpperCase()], [34, rel.title, true], [11, ""], ...wrap(rel.description).map((l) => [12, l, true]), [11, ""], [11, rel.credits]],
      [[11, "TRACKLIST"], [11, ""], ...rel.tracks.map((t, i) => [14, `${String(i + 1).padStart(2, "0")}   ${t[0]}   ${t[1]}${t[2] ? "   (bonus)" : ""}`, true]), [11, ""], [11, "Thank you for buying this record directly from the artist."]],
    ]));
  }
  if (rel.editions.some((e) => e.kinds.includes("artwork"))) {
    const alt = { ...rel.art, bg: rel.art.fg, fg: rel.art.ink, ink: rel.art.bg };
    fs.writeFileSync(path.join(dir, "exclusive-artwork.svg"), coverSvg(alt, rel.title, artist.name, rel.slug + "-exclusive"));
  }
  if (rel.editions.some((e) => e.kinds.includes("video"))) {
    const out = path.join(dir, "studio-session.mp4");
    if (!fs.existsSync(out)) {
      const audio = path.join(FILES, "masters", trackId(rel.slug, 0) + ".wav");
      const color = rel.art.fg.replace("#", "0x");
      await run("ffmpeg", ["-y", "-loglevel", "error", "-t", "15", "-i", audio, "-filter_complex",
        `[0:a]showwaves=s=960x540:mode=cline:colors=${color}:rate=24,format=yuv420p[v]`, "-map", "[v]", "-map", "0:a",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-c:a", "aac", "-b:a", "128k", "-shortest", out]);
    }
  }
}

const jobs = [];
for (const rel of releases) {
  rel.tracks.forEach((_, i) => jobs.push(() => makeTrack(rel, i)));
  if (rel.editions.some((e) => e.kinds.includes("instrumental")))
    rel.tracks.forEach((t, i) => jobs.push(() => makeTrack(rel, i, { instrumental: true })));
}
const total = jobs.length;
let done = 0;
const workers = Array.from({ length: Math.max(2, os.cpus().length) }, async () => {
  while (jobs.length) {
    await jobs.shift()();
    if (++done % 10 === 0 || done === total) console.log(`audio ${done}/${total}`);
  }
});
await Promise.all(workers);
for (const rel of releases) await extras(rel);
console.log("media ready in", FILES);
