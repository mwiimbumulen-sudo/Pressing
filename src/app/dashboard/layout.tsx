import Link from "next/link";
import { redirect } from "next/navigation";
import DashNav from "@/components/DashNav";
import { currentArtist } from "@/lib/auth";
import { portraitUrl } from "@/lib/media";

export const dynamic = "force-dynamic";
export const metadata = { title: "Artist dashboard", robots: { index: false } };

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const ctx = await currentArtist();
  if (!ctx) redirect("/login?next=/dashboard");
  const a = ctx.artist;
  if (!a.onboarded) redirect("/onboarding");
  return (
    <div className="dash" style={{ ["--accent" as any]: a.accent }}>
      <aside className="dash-side">
        <Link href="/" className="wordmark"><i />PRESSING</Link>
        <DashNav />
        <form action="/api/auth/logout" method="post" className="mobile-only"><button className="small muted" style={{ whiteSpace: "nowrap" }}>Sign out</button></form>
        <div className="side-foot" style={{ marginTop: "auto", display: "grid", gap: 12 }}>
          <Link href={`/artist/${a.slug}`} className="row" style={{ gap: 10 }}>
            <img src={portraitUrl(a)} alt="" width={36} height={45} style={{ borderRadius: 4, objectFit: "cover" }} />
            <div style={{ minWidth: 0 }}><div className="small" style={{ fontWeight: 600 }}>{a.name}</div><div className="small muted">View storefront ↗</div></div>
          </Link>
          <form action="/api/auth/logout" method="post"><button className="small muted link">Sign out</button></form>
        </div>
      </aside>
      <div className="dash-main">
        {a.status !== "active" && <div className="notice warn" style={{ marginBottom: 24 }}><strong>Your store is suspended.</strong> Your releases are hidden from the marketplace and you can't publish. Existing buyers keep their downloads. Contact support to resolve this.</div>}
        {children}
      </div>
    </div>
  );
}
