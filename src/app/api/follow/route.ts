import { one, run } from "@/lib/db";
import { libraryCustomer } from "@/lib/library";
import { id, isEmail } from "@/lib/util";

// Follow an artist. Known visitors use their library identity; guests leave an
// email (stored as a customer with marketing opt-in for that artist's updates).
export async function POST(req: Request) {
  const { artistId, email } = await req.json().catch(() => ({}));
  if (typeof artistId !== "string" || !one("SELECT 1 FROM artists WHERE id = ?", artistId)) return Response.json({ error: "Unknown artist" }, { status: 400 });
  let customer = await libraryCustomer();
  if (!customer) {
    if (!isEmail(email)) return Response.json({ error: "Email required" }, { status: 400 });
    const e = email.trim().toLowerCase();
    let c = one<any>("SELECT id, email, name FROM customers WHERE email = ?", e);
    if (!c) { c = { id: id("c_"), email: e, name: null }; run("INSERT INTO customers (id, email, marketing_opt_in) VALUES (?,?,1)", c.id, e); }
    else run("UPDATE customers SET marketing_opt_in = 1 WHERE id = ?", c.id);
    customer = c;
  }
  run("INSERT OR IGNORE INTO follows (customer_id, artist_id) VALUES (?,?)", customer!.id, artistId);
  return Response.json({ ok: true });
}
