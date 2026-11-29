import { one } from "@/lib/db";
import { libraryCustomer, ownsTrack } from "@/lib/library";
import { exists, rangeResponse } from "@/lib/storage";

// Full-length streaming for owners only.
export async function GET(req: Request, { params }: { params: Promise<{ trackId: string }> }) {
  const { trackId } = await params;
  const customer = await libraryCustomer();
  if (!customer || !ownsTrack(customer.id, trackId)) return new Response("Purchase required", { status: 403 });
  const f = one<any>("SELECT storage_key FROM files WHERE track_id = ? AND kind = 'audio' AND format = 'mp3'", trackId);
  if (!f || !exists(f.storage_key)) return new Response("Not found", { status: 404 });
  return rangeResponse(f.storage_key, req, { "Cache-Control": "private, no-store" });
}
