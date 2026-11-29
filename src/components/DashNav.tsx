"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brush, Card, Chart, Disc, Grid, Upload } from "./icons";

const LINKS = [
  ["/dashboard", "Overview", Grid], ["/dashboard/releases", "Music", Disc], ["/dashboard/releases/new", "Upload", Upload],
  ["/dashboard/earnings", "Earnings", Card], ["/dashboard/store", "Storefront", Brush], ["/dashboard/analytics", "Analytics", Chart],
] as const;

export default function DashNav() {
  const p = usePathname();
  const active = (h: string) => (h === "/dashboard" ? p === h : h === "/dashboard/releases" ? p.startsWith(h) && !p.endsWith("/new") : p.startsWith(h));
  return (
    <nav aria-label="Dashboard">
      {LINKS.map(([h, l, I]) => <Link key={h} href={h} aria-current={active(h) ? "page" : undefined}><I size={18} />{l}</Link>)}
    </nav>
  );
}
