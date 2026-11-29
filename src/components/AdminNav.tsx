"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bank, Brush, Card, Disc, Grid, Lock, User, Wave } from "./icons";

export default function AdminNav({ counts }: { counts: { moderation: number; verification: number; payouts: number } }) {
  const p = usePathname();
  const LINKS = [
    ["/admin", "Overview", Grid, 0], ["/admin/moderation", "Moderation", Lock, counts.moderation], ["/admin/artists", "Artists", User, counts.verification],
    ["/admin/releases", "Releases", Disc, 0], ["/admin/featured", "Featured", Brush, 0], ["/admin/customers", "Customers", User, 0],
    ["/admin/transactions", "Transactions", Card, 0], ["/admin/payouts", "Payouts", Bank, counts.payouts], ["/admin/categories", "Categories", Wave, 0],
    ["/admin/settings", "Commission & settings", Grid, 0],
  ] as const;
  return (
    <nav aria-label="Admin">
      {LINKS.map(([h, l, I, n]) => (
        <Link key={h} href={h} aria-current={(h === "/admin" ? p === h : p.startsWith(h)) ? "page" : undefined}>
          <I size={18} />{l}{n > 0 && <span className="nav-badge">{n}</span>}
        </Link>
      ))}
    </nav>
  );
}
