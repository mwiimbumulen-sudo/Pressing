import { one } from "@/lib/db";

// Minimal status for the "confirming payment" screen. Reveals nothing else.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const o = one<{ status: string }>("SELECT status FROM orders WHERE id = ?", (await params).id);
  return Response.json({ status: o?.status ?? "unknown" }, { headers: { "Cache-Control": "no-store" } });
}
