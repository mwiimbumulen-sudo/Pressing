import Link from "next/link";
import { redirect } from "next/navigation";
import AdminNav from "@/components/AdminNav";
import { requireAdmin } from "@/lib/auth";
import { one } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  if (!admin) redirect("/login?next=/admin");
  const n = (sql: string) => one<{ n: number }>(sql)!.n;
  const counts = {
    moderation: n("SELECT COUNT(*) n FROM releases WHERE moderation = 'pending'") + n("SELECT COUNT(*) n FROM reports WHERE status = 'open'"),
    verification: n("SELECT COUNT(*) n FROM artists WHERE verification = 'requested'"),
    payouts: n("SELECT COUNT(*) n FROM payouts WHERE status = 'requested'"),
  };
  return (
    <div className="dash admin" style={{ ["--accent" as any]: "#ff5b2e" }}>
      <aside className="dash-side">
        <Link href="/" className="wordmark"><i />PRESSING</Link>
        <span className="tag" style={{ alignSelf: "flex-start", marginTop: -16 }}>Admin</span>
        <AdminNav counts={counts} />
        <form action="/api/auth/logout" method="post" className="mobile-only"><button className="small muted" style={{ whiteSpace: "nowrap" }}>Sign out</button></form>
        <div className="side-foot" style={{ marginTop: "auto", display: "grid", gap: 10 }}>
          <div className="small"><strong>{admin.name}</strong><div className="muted">Administrator</div></div>
          <form action="/api/auth/logout" method="post"><button className="small muted link">Sign out</button></form>
        </div>
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}
