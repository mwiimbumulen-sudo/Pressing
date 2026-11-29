import { config } from "@/lib/config";
import { one } from "@/lib/db";
import { magicLinkEmail, sendEmail } from "@/lib/email";
import { magicLink } from "@/lib/library";
import { isEmail } from "@/lib/util";

// Always answers the same way so it can't be used to discover who bought what.
export async function POST(req: Request) {
  const { email } = await req.json().catch(() => ({}));
  if (!isEmail(email)) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  const c = one<any>("SELECT c.id FROM customers c WHERE c.email = ? AND EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = 'paid')", email.trim().toLowerCase());
  if (c) await sendEmail(email, "Your Pressing library link", magicLinkEmail(magicLink(c.id)));
  return Response.json({ ok: true, devOutbox: !config.isProd && !config.email.resendKey });
}
