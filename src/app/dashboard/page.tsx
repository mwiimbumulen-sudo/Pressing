import Link from "next/link";
import { LineChart } from "@/components/charts";
import { Brush, Upload } from "@/components/icons";
import ReleaseStatus from "@/components/ReleaseStatus";
import { artistPage } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { overview, revenueSeries, salesByRelease } from "@/lib/analytics";
import { balance } from "@/lib/earnings";
import { date, money, RELEASE_TYPE } from "@/lib/format";
import { artUrl } from "@/lib/media";
import { getSettings } from "@/lib/settings";

const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0);

export default async function Overview({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { artist } = await artistPage();
  const { welcome } = await searchParams;
  const o = overview(artist.id);
  const bal = balance(artist.id);
  const { commissionBps } = getSettings();
  const series = revenueSeries(artist.id, 30).map((d) => ({ x: date(d.d, { day: "numeric", month: "short" }), y: d.rev / 100, sub: `${d.n} ${d.n === 1 ? "sale" : "sales"}` }));
  const catalogue = salesByRelease(artist.id);
  const revDelta = pct(o.thisM.rev, o.lastM.rev);
  const first = artist.name.split(" ")[0].length > 3 ? artist.name.split(" ")[0] : artist.name;

  return (
    <>
      <div className="dash-head">
        <div><span className="eyebrow">Overview</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>{welcome ? `Welcome to Pressing, ${first}.` : `Good to see you, ${first}.`}</h1></div>
        <div className="row">
          <Link href="/dashboard/store" className="btn btn-ghost"><Brush size={18} /> Edit storefront</Link>
          <Link href="/dashboard/releases/new" className="btn btn-primary"><Upload size={18} /> Upload music</Link>
        </div>
      </div>

      {welcome && (
        <div className="panel" style={{ marginBottom: 12, padding: 32, background: "linear-gradient(135deg, color-mix(in oklab, var(--accent) 18%, var(--bg-2)), var(--bg-2) 70%)" }}>
          <h2 className="display d-m" style={{ fontWeight: 400 }}>Your store is open at <Link className="link" href={`/artist/${artist.slug}`}>/artist/{artist.slug}</Link></h2>
          <p className="muted" style={{ maxWidth: "60ch" }}>Next: upload your first release. {artist.verified ? "As a verified artist, it goes live as soon as you publish." : "While your verification is reviewed, each release is checked by our team before it appears in the marketplace — usually within a day."}</p>
          <Link href="/dashboard/releases/new" className="btn btn-signal" style={{ marginTop: 8 }}>Upload your first release</Link>
        </div>
      )}

      <div className="kpis">
        <div className="kpi"><span className="meta">Total revenue</span><span className="v num">{money(bal.gross)}</span><span className="d">Paid by fans, all time</span></div>
        <div className="kpi"><span className="meta">Your earnings</span><span className="v num">{money(bal.lifetime)}</span><span className="d">After platform commission of {money(bal.commission)}{bal.gross ? ` (${Math.round((bal.commission / bal.gross) * 1000) / 10}%)` : ""} · current rate {commissionBps / 100}%</span></div>
        <div className="kpi kpi-accent"><span className="meta">Available balance</span><span className="v num">{money(bal.available)}</span><Link href="/dashboard/earnings" className="d link" style={{ justifySelf: "start" }}>Withdraw →</Link></div>
        <div className="kpi"><span className="meta">Pending earnings</span><span className="v num">{money(bal.pending)}</span><span className="d">Clears {bal.holdDays} days after each sale</span></div>
      </div>
      <div className="kpis" style={{ marginTop: 12 }}>
        <div className="kpi"><span className="meta">Total sales</span><span className="v num">{o.sales}</span><span className="d">{o.thisM.sales} in the last 30 days</span></div>
        <div className="kpi"><span className="meta">Last 30 days</span><span className="v num">{money(o.thisM.rev)}</span><span className={`d ${revDelta >= 0 ? "up" : "down"}`}>{revDelta >= 0 ? "▲" : "▼"} {Math.abs(revDelta)}% vs previous 30 days</span></div>
        <div className="kpi"><span className="meta">Supporters</span><span className="v num">{o.customers}</span><span className="d">People who bought your music</span></div>
        <div className="kpi"><span className="meta">Best-selling release</span><span className="v" style={{ fontSize: 26, lineHeight: 1.1 }}>{o.best?.title ?? "—"}</span><span className="d">{o.best ? `${o.best.n} sales · ${money(o.best.rev)}` : "Your first sale will show here"}</span></div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 20 }}>
            <div><h2>Earnings, last 30 days</h2><span className="small muted">Daily, your share</span></div>
            <Link href="/dashboard/analytics" className="small link muted">Sales analytics</Link>
          </div>
          <LineChart data={series} unit="usd" label="Daily earnings" />
        </div>
        <div className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}><h2>Music catalogue</h2><Link href="/dashboard/releases" className="small link muted">Manage</Link></div>
          {catalogue.length === 0 ? <p className="small muted">No releases yet.</p> : (
            <div style={{ marginTop: 12 }}>
              {catalogue.slice(0, 5).map((r) => (
                <Link key={r.id} href={`/dashboard/releases/${r.id}`} className="row cat-row">
                  <img src={artUrl(r)} alt="" width={40} height={40} style={{ borderRadius: 4 }} />
                  <div style={{ flex: 1, minWidth: 0 }}><div className="small" style={{ fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.title}</div><div className="small muted">{RELEASE_TYPE[r.type]} · {r.n} sales</div></div>
                  <ReleaseStatus status={r.status} moderation={r.moderation} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 12 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><h2>Recent orders</h2><Link href="/dashboard/earnings" className="small link muted">Full ledger</Link></div>
        {o.recent.length === 0 ? <p className="muted small">No orders yet.</p> : (
          <div className="table-wrap"><table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>Fan</th><th>Item</th><th className="hide-s">Where</th><th className="hide-s">When</th><th className="hide-s" style={{ textAlign: "right" }}>Price</th><th style={{ textAlign: "right" }}>You earn</th></tr></thead>
            <tbody>{o.recent.map((r: any, i: number) => (
              <tr key={i}><td>{r.name}</td><td>{r.title}</td><td className="muted hide-s">{countryName(r.country)}</td><td className="muted hide-s">{date(r.paid_at, { day: "numeric", month: "short" })}</td>
                <td className="num muted hide-s" style={{ textAlign: "right" }}>{money(r.unit_cents)}</td><td className="num" style={{ textAlign: "right" }}>{money(r.artist_cents)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
