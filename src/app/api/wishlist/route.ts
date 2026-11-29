import { one, run } from "@/lib/db";
import { libraryCustomer } from "@/lib/library";

export async function POST(req: Request) {
  const { releaseId, remove } = await req.json().catch(() => ({}));
  const customer = await libraryCustomer();
  if (!customer) return Response.json({ error: "Sign in or open your library first." }, { status: 401 });
  if (typeof releaseId !== "string" || !one("SELECT 1 FROM releases WHERE id = ?", releaseId)) return Response.json({ error: "Unknown release" }, { status: 400 });
  if (remove) run("DELETE FROM wishlist WHERE customer_id = ? AND release_id = ?", customer.id, releaseId);
  else run("INSERT OR IGNORE INTO wishlist (customer_id, release_id) VALUES (?,?)", customer.id, releaseId);
  return Response.json({ ok: true });
}
