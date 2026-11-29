import { BarList, LineChart } from "@/components/charts";
import { countries, downloadActivity, funnel, repeatRate, salesByEdition, salesByRelease, weeklySeries } from "@/lib/analytics";
import { artistPage } from "@/lib/auth";
import { date, money } from "@/lib/format";

const cname = (c: string) => { try { return c === "??" ? "Unknown" : new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } };
const rate = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "—");

export default async function Analytics() {
  const { artist } = await artistPage();
  const weekly = weeklySeries(artist.id, 26).map((w) => ({ x: `Wk of ${date(w.d, { day: "numeric", month: "short" })}`, y: w.rev / 100, sub: `${w.n} sales` }));
  const rel = salesByRelease(artist.id);
  const f = funnel(artist.id, 90);
  const geo = countries(artist.id);
  const dl = downloadActivity(artist.id);
  const eds = salesByEdition(artist.id);
  const repeat = repeatRate(artist.id);
  const EDN: Record<string, string> = { standard: "Standard", deluxe: "Deluxe", exclusive: "Exclusive", track: "Single tracks" };

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Analytics</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>How your music is doing</h1></div><span className="small muted">First-party data only · no third-party trackers</span></div>

      <div className="panel">
        <h2>Earnings over time</h2><span className="small muted">Weekly, last 6 months, your share (USD)</span>
        <div style={{ marginTop: 20 }}><LineChart data={weekly} height={260} unit="usd" label="Weekly earnings" /></div>
      </div>

      <div className="panel" style={{ marginTop: 12 }}>
        <h2>Conversion, last 90 days</h2><span className="small muted">From a fan opening a release page to buying it</span>
        <div className="funnel" style={{ marginTop: 18 }}>
          <div><span className="meta">Page views</span><div className="v num">{f.views.toLocaleString()}</div><span className="small muted">100%</span></div>
          <div><span className="meta">Previews played</span><div className="v num">{f.previews.toLocaleString()}</div><span className="small muted">{rate(f.previews, f.views)} of views</span></div>
          <div><span className="meta">Added to bag</span><div className="v num">{f.carts.toLocaleString()}</div><span className="small muted">{rate(f.carts, f.views)} of views</span></div>
          <div><span className="meta">Purchases</span><div className="v num">{f.purchases.toLocaleString()}</div><span className="small muted" style={{ color: "var(--good)" }}>{rate(f.purchases, f.views)} conversion</span></div>
        </div>
      </div>

      <div className="dash-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="panel"><h2>Sales by release</h2><span className="small muted">Your earnings, all time</span>
          <div style={{ marginTop: 20 }}><BarList rows={rel.filter((r) => r.n > 0).map((r) => ({ label: r.title, value: r.rev, sub: `${r.n} sales` }))} unit="cents" /></div></div>
        <div className="panel"><h2>Where your supporters are</h2><span className="small muted">Unique buyers by country (from checkout)</span>
          <div style={{ marginTop: 20 }}><BarList rows={geo.map((g) => ({ label: cname(g.country), value: g.n }))} unit="count" /></div></div>
        <div className="panel"><h2>Editions fans choose</h2><span className="small muted">Earnings by edition</span>
          <div style={{ marginTop: 20 }}><BarList rows={eds.map((e) => ({ label: EDN[e.code] ?? e.code, value: e.rev, sub: `${e.n} sold` }))} unit="cents" /></div></div>
        <div className="panel"><h2>Downloads & loyalty</h2>
          <div className="kpis" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 16 }}>
            <div className="kpi" style={{ background: "var(--bg-3)" }}><span className="meta">Downloads</span><span className="v num">{dl.total.toLocaleString()}</span><span className="d">All time</span></div>
            <div className="kpi" style={{ background: "var(--bg-3)" }}><span className="meta">Repeat buyers</span><span className="v num">{Math.round(repeat * 100)}%</span><span className="d">Bought more than once</span></div>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 12 }}>
        <h2>Top-performing music</h2>
        <div className="table-wrap"><table className="table" style={{ marginTop: 12 }}>
          <thead><tr><th>Release</th><th className="num">Views</th><th className="num hide-s">Previews</th><th className="num">Sales</th><th className="num hide-s">Conversion</th><th className="num">Earned</th></tr></thead>
          <tbody>{rel.map((r) => <tr key={r.id}><td>{r.title}</td><td className="num">{r.views}</td><td className="num hide-s">{r.previews}</td><td className="num">{r.n}</td><td className="num hide-s">{rate(r.n, r.views)}</td><td className="num">{money(r.rev)}</td></tr>)}</tbody>
        </table></div>
      </div>
    </>
  );
}
