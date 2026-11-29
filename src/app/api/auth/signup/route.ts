import { createSession, createUser } from "@/lib/auth";
import { one, run, tx } from "@/lib/db";
import { libraryCustomer } from "@/lib/library";
import { id, isEmail, slugify } from "@/lib/util";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  const name = String(b.name || "").trim().slice(0, 80);
  const password = String(b.password || "");
  const artist = b.role === "artist";
  if (!isEmail(email)) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  if (name.length < 2) return Response.json({ error: artist ? "Enter your artist name." : "Enter your name." }, { status: 400 });
  if (password.length < 8) return Response.json({ error: "Use at least 8 characters for your password." }, { status: 400 });
  if (one("SELECT 1 FROM users WHERE email = ?", email)) return Response.json({ error: "An account with that email already exists. Sign in instead." }, { status: 409 });

  const guest = await libraryCustomer(); // a buyer who just checked out as a guest
  const uid = tx(() => {
    const uid = createUser(email, name, password, artist ? "artist" : "fan");
    if (artist) {
      let slug = slugify(String(b.slug || name)) || "artist";
      for (let i = 2; one("SELECT 1 FROM artists WHERE slug = ?", slug); i++) slug = `${slugify(name)}-${i}`;
      run(`INSERT INTO artists (id, user_id, slug, name, tagline, genres, accent, portrait, cover) VALUES (?,?,?,?,?,?,?,?,?)`,
        id("a_"), uid, slug, name, "", "[]", "#e0b45a", JSON.stringify({ bg: "#17130e", fg: "#e0b45a", light: "#f7dc9b", pose: 1 }), "{}");
    }
    // Purchases are linked only through proof of ownership (library cookie / emailed link), never by email alone.
    if (guest && guest.email === email) run("UPDATE customers SET user_id = ? WHERE id = ? AND user_id IS NULL", uid, guest.id);
    else if (!one("SELECT 1 FROM customers WHERE email = ?", email)) run("INSERT INTO customers (id, email, name, user_id) VALUES (?,?,?,?)", id("c_"), email, name, uid);
    return uid;
  });
  await createSession(uid);
  return Response.json({ ok: true, role: artist ? "artist" : "fan" });
}
