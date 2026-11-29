// Generative artwork for sample releases and artists. Pure functions that
// return SVG strings, so they work in the app (served from /api/art) and in
// Node scripts. Uploaded artwork replaces these via { url }.
// Keep this file free of path aliases and non-erasable TS syntax: scripts
// import it directly with Node's built-in type stripping.

export type ArtSpec = { style?: string; bg?: string; fg?: string; ink?: string; url?: string };
export type PortraitSpec = { bg?: string; fg?: string; light?: string; pose?: number; url?: string };

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

const grain = (id: string, o = 0.22) => `<filter id="${id}" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch"/>
<feColorMatrix type="saturate" values="0"/>
<feComponentTransfer><feFuncA type="table" tableValues="0 ${o}"/></feComponentTransfer></filter>`;

export function coverSvg(spec: ArtSpec, title: string, artist: string, seed = title) {
  const W = 1000;
  const bg = spec.bg || "#111", fg = spec.fg || "#ddd", ink = spec.ink || "#fff";
  const r = rng(seed);
  const T = esc(title), A = esc(artist.toUpperCase());
  let body = "";
  const caption = (color: string, y = 930) =>
    `<text x="64" y="96" font-family="${SANS}" font-size="22" letter-spacing="7" fill="${color}" opacity=".85">${A}</text>
     <text x="64" y="${y}" font-family="${SERIF}" font-size="44" fill="${color}">${T}</text>`;

  switch (spec.style) {
    case "sun": {
      const cy = 520 + r() * 60, rad = 250 + r() * 70;
      let stripes = "";
      for (let i = 0; i < 14; i++) {
        const y = 640 + i * (8 + i * 1.6);
        stripes += `<rect x="0" y="${y.toFixed(1)}" width="${W}" height="${(2 + i * 0.9).toFixed(1)}" fill="${bg}"/>`;
      }
      body = `<defs><radialGradient id="glow" cx="50%" cy="${(cy / 10).toFixed(0)}%" r="60%"><stop offset="0" stop-color="${fg}" stop-opacity=".35"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient>
        <clipPath id="hz"><rect width="${W}" height="640"/></clipPath><clipPath id="lo"><rect y="640" width="${W}" height="360"/></clipPath></defs>
        <rect width="${W}" height="${W}" fill="url(#glow)"/>
        <circle cx="500" cy="${cy}" r="${rad}" fill="${fg}" clip-path="url(#hz)"/>
        <g clip-path="url(#lo)" opacity=".55"><circle cx="500" cy="${1280 - cy}" r="${rad}" fill="${fg}"/>${stripes}</g>
        <rect x="0" y="639" width="${W}" height="1.5" fill="${ink}" opacity=".5"/>${caption(ink)}`;
      break;
    }
    case "arch": {
      const w = 420, h = 640, x = 290, y = 230;
      body = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${fg}"/>
        <rect x="${x}" y="${y + w / 2}" width="${w}" height="${h - w / 2}" fill="${fg}"/>
        <circle cx="500" cy="${y + 250 + r() * 120}" r="${70 + r() * 30}" fill="${ink}" opacity=".92"/>
        <rect x="${x - 40}" y="${y + h}" width="${w + 80}" height="2" fill="${ink}" opacity=".6"/>
        <rect x="40" y="40" width="920" height="920" fill="none" stroke="${fg}" stroke-width="2" opacity=".6"/>${caption(ink, 944)}`;
      break;
    }
    case "type": {
      const words = title.replace(/[()]/g, "").split(/\s+/).slice(0, 3);
      const fs = words.length > 2 ? 230 : 290;
      body = words.map((w, i) => `<text x="40" y="${300 + i * fs * 0.86}" font-family="${SERIF}" font-weight="700" font-size="${fs}" letter-spacing="-12" fill="${ink}">${esc(w.toLowerCase())}</text>`).join("") +
        `<text x="64" y="940" font-family="${SANS}" font-size="22" letter-spacing="7" fill="${fg}">${A}</text>
         <circle cx="890" cy="900" r="40" fill="${fg}"/>`;
      break;
    }
    case "grid": {
      const n = 4, s = W / n, cols = [fg, ink, bg];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = i * s, y = j * s, c = cols[Math.floor(r() * 3)], k = Math.floor(r() * 4);
        const cx = x + (k % 2 ? s : 0), cy = y + (k > 1 ? s : 0);
        body += r() < 0.62
          ? `<path d="M${cx} ${cy} L${cx === x ? x + s : x} ${cy} A${s} ${s} 0 0 ${k === 0 || k === 3 ? 1 : 0} ${cx} ${cy === y ? y + s : y} Z" fill="${c}"/>`
          : r() < 0.5 ? `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s * 0.32}" fill="${c}"/>` : "";
      }
      body += `<rect x="0" y="842" width="${W}" height="158" fill="${bg}"/>${caption(fg, 935).replace(/<text x="64" y="96"[^>]*>[^<]*<\/text>/, `<text x="64" y="890" font-family="${SANS}" font-size="20" letter-spacing="7" fill="${fg}" opacity=".8">${A}</text>`).replace('y="935"', 'y="950"')}`;
      break;
    }
    case "wave": {
      for (let i = 0; i < 30; i++) {
        const y0 = 200 + i * 20;
        let d = `M60 ${y0}`;
        for (let x = 60; x <= 940; x += 10) {
          const env = Math.exp(-Math.pow((x - 500) / 170, 2));
          const amp = env * (30 + 60 * Math.sin((i / 29) * Math.PI));
          d += ` L${x} ${(y0 - amp * Math.abs(Math.sin(x * 0.045 + i * 0.6 + r() * 0.4))).toFixed(1)}`;
        }
        body += `<path d="${d}" fill="${bg}" stroke="${fg}" stroke-width="2.2"/>`;
      }
      body += caption(ink);
      break;
    }
    case "rings": {
      const cx = 380 + r() * 240, cy = 420 + r() * 140;
      for (let i = 0; i < 48; i++) body += `<circle cx="${cx}" cy="${cy}" r="${120 + i * 12}" fill="none" stroke="${fg}" stroke-width="${i % 7 === 0 ? 3 : 1}" opacity="${(0.9 - i * 0.015).toFixed(2)}"/>`;
      body += `<circle cx="${cx}" cy="${cy}" r="104" fill="${fg}"/><circle cx="${cx}" cy="${cy}" r="9" fill="${bg}"/>${caption(ink)}`;
      break;
    }
    case "split": {
      const sx = 380 + r() * 200;
      body = `<rect x="${sx}" width="${W - sx}" height="${W}" fill="${fg}"/>
        <circle cx="${sx}" cy="${420 + r() * 120}" r="190" fill="${ink}"/>
        <text x="64" y="96" font-family="${SANS}" font-size="22" letter-spacing="7" fill="${fg}">${A}</text>
        <text x="${sx + 40}" y="930" font-family="${SERIF}" font-size="44" fill="${bg}">${T}</text>`;
      break;
    }
    default:
      body = caption(ink);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}"><defs>${grain("n")}</defs>
<rect width="${W}" height="${W}" fill="${bg}"/>${body}<rect width="${W}" height="${W}" filter="url(#n)"/></svg>`;
}

export function portraitSvg(p: PortraitSpec, seed: string) {
  const bg = p.bg || "#111", fg = p.fg || "#ccc", light = p.light || "#fff";
  const pose = p.pose ?? 0;
  const hx = [500, 470, 520][pose] ?? 500, tilt = [0, -6, 8][pose] ?? 0;
  const r = rng(seed);
  const hair = [
    `<circle cx="${hx}" cy="470" r="205"/>`,                                       // full afro
    `<ellipse cx="${hx}" cy="430" rx="160" ry="150"/>`,                            // short crop
    `<ellipse cx="${hx + 10}" cy="360" rx="175" ry="150"/><ellipse cx="${hx + 30}" cy="270" rx="150" ry="95"/>`, // headwrap
  ][pose % 3];
  // Tight, cropped head-and-shoulders: scaled up so it reads as a portrait, not an avatar.
  const figure = `<g transform="translate(${hx} 640) scale(1.32) translate(${-hx} -640) rotate(${tilt} ${hx} 520)">
    ${hair}
    <path d="M${hx - 420} 1300 C${hx - 400} 1010 ${hx - 300} 905 ${hx - 110} 870 C${hx - 80} 830 ${hx - 70} 790 ${hx - 70} 700 L${hx + 70} 700 C${hx + 70} 790 ${hx + 80} 830 ${hx + 110} 870 C${hx + 300} 905 ${hx + 400} 1010 ${hx + 420} 1300 Z"/>
    <ellipse cx="${hx}" cy="540" rx="138" ry="180"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1250" width="1000" height="1250" preserveAspectRatio="xMidYMid slice"><defs>${grain("n", 0.3)}
  <radialGradient id="halo" cx="${(hx / 1000).toFixed(2)}" cy=".4" r=".55"><stop offset="0" stop-color="${light}" stop-opacity=".95"/><stop offset=".28" stop-color="${fg}" stop-opacity=".75"/><stop offset=".62" stop-color="${fg}" stop-opacity=".12"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient>
  <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".82"/><stop offset="1" stop-color="#000" stop-opacity=".96"/></linearGradient>
  <filter id="blur"><feGaussianBlur stdDeviation="${(5 + r() * 3).toFixed(1)}"/></filter></defs>
  <rect width="1000" height="1250" fill="${bg}"/><rect width="1000" height="1250" fill="url(#halo)"/>
  <g fill="${light}" filter="url(#blur)" opacity=".9" transform="translate(-7 -3)">${figure}</g>
  <g fill="#0a0908" opacity=".93">${figure}</g>
  <rect width="1000" height="1250" filter="url(#n)"/></svg>`;
}

export function bannerSvg(p: PortraitSpec, seed: string) {
  const bg = p.bg || "#111", fg = p.fg || "#ccc";
  const r = rng(seed + "banner");
  let rings = "";
  const cx = 1100 + r() * 300, cy = 300 + r() * 200;
  for (let i = 0; i < 40; i++) rings += `<circle cx="${cx}" cy="${cy}" r="${80 + i * 22}" fill="none" stroke="${fg}" stroke-width="1.2" opacity="${(0.5 - i * 0.011).toFixed(2)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 800" width="1600" height="800" preserveAspectRatio="xMidYMid slice"><defs>${grain("n", 0.25)}
  <radialGradient id="g" cx="${(cx / 1600).toFixed(2)}" cy="${(cy / 800).toFixed(2)}" r=".7"><stop offset="0" stop-color="${fg}" stop-opacity=".45"/><stop offset="1" stop-color="${bg}" stop-opacity="0"/></radialGradient></defs>
  <rect width="1600" height="800" fill="${bg}"/><rect width="1600" height="800" fill="url(#g)"/>${rings}<rect width="1600" height="800" filter="url(#n)"/></svg>`;
}
