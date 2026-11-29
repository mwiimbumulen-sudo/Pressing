import { one } from "@/lib/db";
import { bannerSvg, coverSvg, portraitSvg } from "@/lib/art";
import { exists, rangeResponse } from "@/lib/storage";

// Public artwork. Generative SVG for sample data, or an uploaded image.
export async function GET(req: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const headers = { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" };
  if (kind === "r") {
    const r = one<any>("SELECT r.id, r.title, r.slug, r.artwork, a.name FROM releases r JOIN artists a ON a.id = r.artist_id WHERE r.id = ?", id);
    if (!r) return new Response("Not found", { status: 404 });
    const spec = JSON.parse(r.artwork || "{}");
    if (spec.key && exists(spec.key)) return rangeResponse(spec.key, req, headers);
    return svg(coverSvg(spec, r.title, r.name, r.slug), headers);
  }
  const a = one<any>("SELECT id, slug, portrait, cover FROM artists WHERE id = ?", id);
  if (!a) return new Response("Not found", { status: 404 });
  const spec = JSON.parse((kind === "b" ? a.cover : a.portrait) || "{}");
  if (spec.key && exists(spec.key)) return rangeResponse(spec.key, req, headers);
  const base = JSON.parse(a.portrait || "{}");
  return svg(kind === "b" ? bannerSvg({ ...base, ...spec }, a.slug) : portraitSvg(spec, a.slug), headers);
}

const svg = (s: string, h: Record<string, string>) => new Response(s, { headers: { ...h, "Content-Type": "image/svg+xml; charset=utf-8" } });
