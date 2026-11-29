import "server-only";
import { cookies } from "next/headers";
import { config } from "./config";
import { all, one, run } from "./db";
import { currentUser } from "./auth";
import { hmac, safeEqual, sha256 } from "./util";

/**
 * Library access works without an account:
 *  - Every paid order has a random access key (only its hash is stored). The
 *    key is shown on the success page and emailed with the receipt.
 *  - Opening /library/access?order=…&key=… verifies the key and sets a signed,
 *    httpOnly `pr_lib` cookie bound to that customer.
 *  - A fan can also request a signed magic link by email at any time.
 *  - Signed-in users see the library of the customer record linked to them.
 */
const COOKIE = "pr_lib";
const LIB_DAYS = 180;

function sign(payload: object) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(body, config.secret)}`;
}
export function verifySigned<T>(t: string | undefined | null): T | null {
  if (!t) return null;
  const [body, sig] = t.split(".");
  if (!body || !sig || !safeEqual(sig, hmac(body, config.secret))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    if (p.x && Date.now() > p.x) return null;
    return p as T;
  } catch { return null; }
}
export const signPayload = sign;

export async function grantLibraryCookie(customerId: string) {
  const jar = await cookies();
  jar.set(COOKIE, sign({ c: customerId, x: Date.now() + LIB_DAYS * 864e5 }), {
    httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/", maxAge: LIB_DAYS * 86400,
  });
}

export function magicLink(customerId: string, days = 3) {
  return `${config.appUrl}/library/access?t=${encodeURIComponent(sign({ c: customerId, m: 1, x: Date.now() + days * 864e5 }))}`;
}

export function verifyOrderKey(orderId: string, key: string) {
  const o = one<any>("SELECT id, customer_id, status, access_key_hash FROM orders WHERE id = ?", orderId);
  if (!o || !key || !safeEqual(o.access_key_hash, sha256(key))) return null;
  return o as { id: string; customer_id: string; status: string };
}

/** Resolve which customer the current visitor is allowed to act as. */
export async function libraryCustomer(): Promise<{ id: string; email: string; name: string | null } | null> {
  const user = await currentUser();
  if (user) {
    const c = one<any>("SELECT id, email, name FROM customers WHERE user_id = ?", user.id);
    if (c) return c;
  }
  const p = verifySigned<{ c: string }>((await cookies()).get(COOKIE)?.value);
  if (!p) return null;
  const c = one<any>("SELECT id, email, name, user_id FROM customers WHERE id = ?", p.c);
  if (c && user && !c.user_id) run("UPDATE customers SET user_id = ? WHERE id = ?", user.id, c.id); // claim on sign-in
  return c ?? null;
}

export function ownsTrack(customerId: string, trackId: string) {
  return !!one(
    `SELECT 1 FROM entitlements e JOIN tracks t ON t.id = ? JOIN orders o ON o.id = e.order_id AND o.status = 'paid'
     WHERE e.customer_id = ? AND ((e.track_id = t.id) OR (e.track_id IS NULL AND e.release_id = t.release_id
       AND (t.bonus = 0 OR EXISTS (SELECT 1 FROM editions ed WHERE ed.id = e.edition_id AND ed.include_bonus = 1))))`,
    trackId, customerId,
  );
}

export function ownedReleaseIds(customerId: string): Set<string> {
  return new Set(all<{ release_id: string }>(
    "SELECT DISTINCT e.release_id FROM entitlements e JOIN orders o ON o.id = e.order_id WHERE o.status='paid' AND e.customer_id = ? AND e.track_id IS NULL",
    customerId,
  ).map((r) => r.release_id));
}
