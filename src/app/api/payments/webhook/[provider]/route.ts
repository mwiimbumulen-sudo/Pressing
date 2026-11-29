import { fulfil } from "@/lib/orders";
import { providers, type ProviderId } from "@/lib/payments";

// Point each provider's webhook at /api/payments/webhook/{stripe|paystack|flutterwave}.
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const p = providers[provider as ProviderId];
  if (!p || provider === "sandbox" || !p.configured()) return new Response("Unknown provider", { status: 404 });
  const raw = await req.text();
  let v;
  try { v = await p.webhook(req, raw); } catch (e) { console.error(`[webhook ${provider}]`, e); return new Response("Bad payload", { status: 400 }); }
  if (!v) return new Response("Ignored", { status: 200 }); // invalid signature or irrelevant event
  const result = await fulfil(p.id, v);
  return Response.json({ received: true, result });
}
