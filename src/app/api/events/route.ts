import { one, run } from "@/lib/db";

// First-party, cookie-free analytics events (view / preview / add_to_cart).
const TYPES = new Set(["view", "preview", "add_to_cart", "checkout"]);

export async function POST(req: Request) {
  try {
    const { type, releaseId } = await req.json();
    if (!TYPES.has(type) || typeof releaseId !== "string") return new Response(null, { status: 204 });
    const r = one<any>("SELECT artist_id FROM releases WHERE id = ?", releaseId);
    if (r) run("INSERT INTO events (type, artist_id, release_id, country) VALUES (?,?,?,?)", type, r.artist_id, releaseId, req.headers.get("x-vercel-ip-country") || req.headers.get("cf-ipcountry"));
  } catch {}
  return new Response(null, { status: 204 });
}
