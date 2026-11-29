import { adminPage } from "@/lib/auth";
import Link from "next/link";
import { LineChart, BarList } from "@/components/charts";
import { all, one } from "@/lib/db";
import { platformTotals } from "@/lib/earnings";
import { date, money } from "@/lib/format";
import { config } from "@/lib/config";
import { providers } from "@/lib/payments";
import { getSettings } from "@/lib/settings";

export default async function AdminOverview() {
  await adminPage();
  const t = platformTotals();
  const s = getSettings();
  const n = (sql: string) => one<{ n: number }>(sql)!.n;
  const m30 = one<any>(`SELECT COALESCE(SUM(oi.unit_cents),0) gmv, COALESCE(SUM(oi.unit_cents - oi.artist_cents),0) commission, COUNT(DISTINCT o.id) orders
    FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' WHERE o.paid_at > datetime('now','-30 days')`);
  const rows = all<{ d: string; v: number }>(`SELECT date(o.paid_at) d, SUM(oi.unit_cents) v FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid'
    WHERE o.paid_at >= date('now','-29 days') GROUP BY d`);
  const map = new Map(rows.map((r) => [r.d, r.v]));
  const series = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10); return { x: date(d, { day: "numeric", month: "short" }), y: (map.get(d) ?? 0) / 100 }; });
  const topArtists = all<any>(`SELECT a.name, SUM(oi.unit_cents) v FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid' JOIN artists a ON a.id = oi.artist_id
    WHERE o.paid_at > datetime('now','-30 days') GROUP BY a.id ORDER BY v DESC LIMIT 6`);
  const owed = one<{ c: number }>(`SELECT COALESCE((SELECT SUM(artist_cents) FROM order_items oi JOIN orders o ON o.id = oi.order_id AND o.status='paid'),0)
    - COALESCE((SELECT SUM(amount_cents) FROM payouts WHERE status = 'paid'),0) c`)!.c;
  const queue = [
    ["Releases awaiting review", n("SELECT COUNT(*) n FROM releases WHERE moderation='pending'"), "/admin/moderation"],
    ["Open reports", n("SELECT COUNT(*) n FROM reports WHERE status='open'"), "/admin/moderation"],
    ["Verification requests", n("SELECT COUNT(*) n FROM artists WHERE verification='requested'"), "/admin/artists?filter=requested"],
    ["Payout requests", n("SELECT COUNT(*) n FROM payouts WHERE status='requested'"), "/admin/payouts"],
  ] as const;
  const live = (Object.values(providers).filter((p) => p.id !== "sandbox" && p.configured()).map((p) => p.id));

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Marketplace</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Overview</h1></div>
        <Link href="/" className="btn btn-ghost btn-sm">View marketplace ↗</Link></div>

      <div className="kpis">
        <div className="kpi"><span className="meta">Gross sales (GMV)</span><span className="v num">{money(t.gmv)}</span><span className="d">{money(m30.gmv)} in the last 30 days</span></div>
        <div className="kpi kpi-accent"><span className="meta">Platform commission</span><span className="v num">{money(t.commission)}</span><span className="d">{money(m30.commission)} last 30 days · rate {s.commissionBps / 100}%</span></div>
        <div className="kpi"><span className="meta">Owed to artists</span><span className="v num">{money(owed)}</span><span className="d">Earned minus completed payouts</span></div>
        <div className="kpi"><span className="meta">Orders</span><span className="v num">{t.orders.toLocaleString()}</span><span className="d">{m30.orders} last 30 days · {t.customers} customers</span></div>
      </div>
      <div className="kpis" style={{ marginTop: 12 }}>
        {queue.map(([l, v, h]) => (
          <Link key={l} href={h} className="kpi" style={{ borderColor: v ? "rgba(255,91,46,.4)" : undefined }}><span className="meta">Needs attention</span><span className="v num">{v}</span><span className="d">{l} →</span></Link>
        ))}
      </div>

      <div className="dash-grid">
        <div className="panel"><h2>Gross sales, last 30 days</h2><span className="small muted">All artists, before commission</span>
          <div style={{ marginTop: 20 }}><LineChart data={series} unit="usd" label="Daily gross sales" /></div></div>
        <div className="panel"><h2>Top artists, last 30 days</h2><span className="small muted">Gross sales</span>
          <div style={{ marginTop: 20 }}><BarList rows={topArtists.map((a) => ({ label: a.name, value: a.v }))} unit="cents" /></div></div>
      </div>

      <div className="panel" style={{ marginTop: 12 }}>
        <h2>Platform status</h2>
        <p className="small muted" style={{ margin: "4px 0 16px" }}>What is fully operational in this build, and what is simulated until a provider is connected.</p>
        <div className="status-grid">
          {[
            ["Accounts, roles & sessions", true, "Customers, artists, administrators — scrypt passwords, httpOnly sessions, role-guarded pages and APIs."],
            ["Uploads & audio processing", true, "Artwork, masters and previews stored privately; ffmpeg creates MP3/WAV/FLAC and 30-second previews."],
            ["Catalogue, moderation & discovery", true, "Publishing, review queue, reports, featured content, categories, search."],
            ["Digital delivery", true, "Signed, expiring download links, ownership checks, per-file limits, refund revocation."],
            ["Commission & earnings ledger", true, "Commission locked per sale; pending vs available balances; payout requests."],
            ["Card & mobile-money payments", live.length > 0, live.length ? `Live via ${live.join(", ")}.` : config.sandboxPayments ? `${config.demoMode ? "Simulated: DEMO_MODE sandbox gateway — no money moves." : "Simulated: sandbox gateway (dev only)."} Add Stripe, Paystack or Flutterwave keys to go live.` : "Not configured: add provider keys."],
            ["Artist payout transfers", false, "Simulated: admins mark requests paid. Connect Flutterwave Transfers or Stripe Connect to move money."],
            ["Refunds to the buyer's card", false, "Simulated: refunding here revokes access and earnings; return the money in the provider dashboard."],
            ["Transactional email", !!config.email.resendKey, config.email.resendKey ? "Live via Resend." : "Simulated: written to the dev outbox. Add RESEND_API_KEY."],
          ].map(([l, ok, d]) => (
            <div key={l as string} className="status-item"><span className={`tag ${ok ? "tag-free" : ""}`}>{ok ? "Operational" : "Simulated"}</span><strong>{l}</strong><span className="small muted">{d}</span></div>
          ))}
        </div>
      </div>
    </>
  );
}
