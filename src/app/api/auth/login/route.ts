import { createSession, verifyPassword } from "@/lib/auth";
import { one } from "@/lib/db";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  const u = one<any>("SELECT id, role, password_hash FROM users WHERE email = ?", String(email || "").trim().toLowerCase());
  // Always run a hash comparison to keep timing similar for unknown emails.
  const ok = verifyPassword(String(password || ""), u?.password_hash ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAA");
  if (!u || !ok) return Response.json({ error: "That email and password don't match." }, { status: 401 });
  await createSession(u.id);
  return Response.json({ ok: true, role: u.role });
}
