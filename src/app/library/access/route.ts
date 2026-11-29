import { NextResponse } from "next/server";
import { grantLibraryCookie, verifySigned } from "@/lib/library";
import { one } from "@/lib/db";

// Magic-link landing: verifies the signed link and opens the library on this device.
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get("t");
  const p = verifySigned<{ c: string; m?: number }>(t);
  if (!p?.m || !one("SELECT 1 FROM customers WHERE id = ?", p.c)) return NextResponse.redirect(new URL("/library?expired=1", req.url));
  await grantLibraryCookie(p.c);
  return NextResponse.redirect(new URL("/library", req.url));
}
