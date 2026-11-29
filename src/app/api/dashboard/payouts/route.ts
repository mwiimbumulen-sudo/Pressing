import { currentArtist } from "@/lib/auth";
import { run } from "@/lib/db";
import { balance } from "@/lib/earnings";
import { id } from "@/lib/util";

/**
 * Request a withdrawal of the available balance. This creates a real payout
 * record that an administrator processes. The transfer itself is SIMULATED
 * until a payout provider (Flutterwave Transfers, Stripe Connect…) is wired in.
 */
export async function POST(req: Request) {
  const ctx = await currentArtist();
  if (!ctx) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const a = ctx.artist;
  if (a.status !== "active") return Response.json({ error: "Payouts are paused while your account is suspended." }, { status: 403 });
  if (!a.payout_method || !a.payout_details) return Response.json({ error: "Add a payout method in your storefront settings first." }, { status: 400 });
  const { amount } = await req.json().catch(() => ({}));
  const b = balance(a.id);
  const cents = Number.isInteger(amount) ? amount : b.available;
  if (cents < b.minPayout) return Response.json({ error: `The minimum withdrawal is $${(b.minPayout / 100).toFixed(2)}.` }, { status: 400 });
  if (cents > b.available) return Response.json({ error: "That's more than your available balance." }, { status: 400 });
  run("INSERT INTO payouts (id, artist_id, amount_cents, method, destination) VALUES (?,?,?,?,?)",
    id("po_"), a.id, cents, a.payout_method, JSON.parse(a.payout_details).label ?? "On file");
  return Response.json({ ok: true });
}
