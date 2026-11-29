// URL helpers shared by server and client components.
type Spec = { url?: string; v?: number | string };
const parse = (s: unknown): Spec | undefined => {
  if (typeof s !== "string") return s as Spec | undefined;
  try { return JSON.parse(s); } catch { return undefined; }
};
const ver = (s?: Spec) => (s?.v ? `?v=${s.v}` : "");

export function artUrl(r: { id: string; artwork?: string | Spec }) {
  const a = parse(r.artwork);
  return a?.url || `/api/art/r/${r.id}${ver(a)}`;
}
export function portraitUrl(a: { id: string; portrait?: string | Spec }) {
  const p = parse(a.portrait);
  return p?.url || `/api/art/p/${a.id}${ver(p)}`;
}
export function bannerUrl(a: { id: string; cover?: string | Spec }) {
  const c = parse(a.cover);
  return c?.url || `/api/art/b/${a.id}${ver(c)}`;
}
export const previewUrl = (trackId: string) => `/api/preview/${trackId}`;
export const streamUrl = (trackId: string) => `/api/stream/${trackId}`;
