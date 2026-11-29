import Breakdown from "@/components/Breakdown";
import PayoutRequest from "@/components/PayoutRequest";
import { artistPage } from "@/lib/auth";
import { balance, ledger, payouts } from "@/lib/earnings";
import { date, money } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function Earnings() {
  const { artist } = await artistPage();
  const b = balance(artist.id);
  const rows = ledger(artist.id, 60);
  const history = payouts(artist.id);
  const { commissionBps } = getSettings();
  const dest = artist.payout_details ? JSON.parse(artist.payout_details).label : null;

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Earnings</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Your money</h1></div></div>

      <div className="dash-grid" style={{ gridTemplateColumns: "1.3fr 1fr", marginTop: 0 }}>
        <div className="panel kpi-accent" style={{ padding: 28 }}>
          <span className="meta">Available to withdraw</span>
          <div className="display num" style={{ fontSize: "clamp(48px, 6vw, 80px)", lineHeight: 1, margin: "10px 0 20px" }}>{money(b.available)}</div>
          <PayoutRequest available={b.available} min={b.minPayout} destination={dest} />
        </div>
        <div className="panel">
          <h2>How your balance works</h2>
          <div className="breakdown" style={{ marginTop: 14 }}>
            <div><span>Lifetime earnings</span><span className="num">{money(b.lifetime)}</span></div>
            <div><span>Pending (sales from the last {b.holdDays} days)</span><span className="num">− {money(b.pending)}</span></div>
            <div><span>Withdrawals in progress</span><span className="num">− {money(b.requested)}</span></div>
            <div><span>Already paid out</span><span className="num">− {money(b.paidOut)}</span></div>
            <hr className="divider" style={{ margin: "6px 0" }} />
            <div><strong style={{ color: "var(--ink)" }}>Available</strong><strong className="num" style={{ color: "var(--ink)" }}>{money(b.available)}</strong></div>
          </div>
          {b.nextRelease && <p className="small muted" style={{ marginTop: 14 }}>Next pending amount clears on {date(b.nextRelease)}.</p>}
          <hr className="divider" style={{ margin: "20px 0" }} />
          <h2 style={{ marginBottom: 10 }}>On a $10.00 sale</h2>
          <Breakdown cents={1000} bps={commissionBps} artist="You" />
        </div>
      </div>

      <div className="panel" style={{ marginTop: 12 }}>
        <h2>Withdrawals</h2>
        <p className="small muted" style={{ margin: "4px 0 0" }}><span className="tag" style={{ marginRight: 8 }}>Simulated</span>Requests are recorded and processed by an administrator; the actual transfer isn't connected to a payout provider yet.</p>
        {history.length === 0 ? <p className="small muted">No withdrawals yet.</p> : (
          <div className="table-wrap"><table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>Requested</th><th>To</th><th>Status</th><th className="hide-s">Reference</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
            <tbody>{history.map((p) => (
              <tr key={p.id}><td className="muted">{date(p.created_at, { day: "numeric", month: "short", year: "numeric" })}</td><td>{p.destination}</td>
                <td><span className={`status ${p.status}`}>{p.status === "requested" ? "Processing" : p.status[0].toUpperCase() + p.status.slice(1)}</span></td>
                <td className="muted hide-s">{p.reference ?? "—"}</td><td className="num" style={{ textAlign: "right" }}>{money(p.amount_cents)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <div className="panel" style={{ marginTop: 12 }}>
        <h2>Sales ledger</h2><span className="small muted">Every sale, with the commission rate locked in at the time</span>
        <div className="table-wrap"><table className="table" style={{ marginTop: 12 }}>
          <thead><tr><th>Date</th><th>Item</th><th className="num" style={{ textAlign: "right" }}>Fan paid</th><th className="num hide-s" style={{ textAlign: "right" }}>Commission</th><th className="num" style={{ textAlign: "right" }}>You earn</th><th className="hide-s">Status</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}><td className="muted">{date(r.paid_at, { day: "numeric", month: "short" })}</td><td>{r.title}</td>
              <td className="num" style={{ textAlign: "right" }}>{money(r.unit_cents)}</td>
              <td className="num muted hide-s" style={{ textAlign: "right" }}>{money(r.platform_cents)} <span className="small">({r.commission_bps / 100}%)</span></td>
              <td className="num" style={{ textAlign: "right" }}>{money(r.artist_cents)}</td>
              <td className="hide-s"><span className={`status ${r.state === "pending" ? "pending" : "paid"}`}>{r.state === "pending" ? "Pending" : "Available"}</span></td></tr>
          ))}</tbody>
        </table></div>
      </div>
    </>
  );
}
