import { one } from "@/lib/db";
import { currentArtist } from "@/lib/auth";
import { VISIBLE } from "@/lib/queries";
import { exists, rangeResponse } from "@/lib/storage";

// Public 30-second preview clips. Only the clip is reachable here — never the master.
export async function GET(req: Request, { params }: { params: Promise<{ trackId: string }> }) {
  const { trackId } = await params;
  const t = one<any>(
    `SELECT t.preview_key FROM tracks t JOIN releases r ON r.id = t.release_id JOIN artists a ON a.id = r.artist_id
     WHERE t.id = ? AND ((${VISIBLE}) OR r.artist_id = ?)`, trackId, (await currentArtist())?.artist.id ?? "");
  if (!t?.preview_key || !t.preview_key.startsWith("previews/") || !exists(t.preview_key)) return new Response("Not found", { status: 404 });
  return rangeResponse(t.preview_key, req, { "Cache-Control": "public, max-age=3600" });
}
