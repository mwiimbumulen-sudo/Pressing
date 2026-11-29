import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one, run } from "./db";
import { id, sha256, token } from "./util";

const COOKIE = "pr_session";
const DAYS = 30;

export type User = { id: string; email: string; name: string; role: "fan" | "artist" | "admin" };

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export function verifyPassword(pw: string, stored: string) {
  const [alg, s, k] = stored.split("$");
  if (alg !== "scrypt" || !s || !k) return false;
  const key = crypto.scryptSync(pw, Buffer.from(s, "base64"), 64, { N: 16384, r: 8, p: 1 });
  const want = Buffer.from(k, "base64");
  return key.length === want.length && crypto.timingSafeEqual(key, want);
}

export async function createSession(userId: string) {
  const t = token(32);
  const expires = new Date(Date.now() + DAYS * 864e5);
  run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?,?,?)", sha256(t), userId, expires.toISOString());
  const jar = await cookies();
  jar.set(COOKIE, t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) run("DELETE FROM sessions WHERE id = ?", sha256(t));
  jar.set(COOKIE, "", { path: "/", maxAge: 0 });
}

export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const row = one<User & { expires_at: string }>(
    `SELECT u.id, u.email, u.name, u.role, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    sha256(t),
  );
  if (!row || new Date(row.expires_at) < new Date()) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export async function currentArtist() {
  const user = await currentUser();
  if (!user) return null;
  const artist = one<any>("SELECT * FROM artists WHERE user_id = ?", user.id);
  return artist ? { user, artist } : null;
}

export function createUser(email: string, name: string, password: string, role: User["role"] = "fan") {
  const uid = id("u_");
  run(
    "INSERT INTO users (id, email, name, password_hash, role) VALUES (?,?,?,?,?)",
    uid, email.trim().toLowerCase(), name.trim(), hashPassword(password), role,
  );
  return uid;
}

/* ── Role guards ─────────────────────────────────────────────────────
   customer (role "fan"), artist, admin. Pages redirect; APIs return 401/403. */
export async function requireAdmin() {
  const u = await currentUser();
  return u?.role === "admin" ? u : null;
}
export const roleLabel = (r: User["role"]) => (r === "fan" ? "Customer" : r === "artist" ? "Artist" : "Administrator");
export const homeFor = (r: User["role"]) => (r === "admin" ? "/admin" : r === "artist" ? "/dashboard" : "/library");

/** For dashboard pages: Next renders pages in parallel with layouts, so each page guards itself too. */
export async function artistPage() {
  const ctx = await currentArtist();
  if (!ctx) redirect("/login?next=/dashboard");
  return ctx;
}

export async function adminPage() {
  const u = await requireAdmin();
  if (!u) redirect("/login?next=/admin");
  return u;
}
