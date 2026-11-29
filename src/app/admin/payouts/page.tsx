import { adminPage } from "@/lib/auth";
import AdminAction from "@/components/AdminAction";
import { all } from "@/lib/db";
import { balance } from "@/lib/earnings";
import { date, money } from "@/lib/format";

export default async function AdminPayouts() {
  await adminPage();
  const requested = all<any>("SELECT p.*, a.name, a.slug FROM payouts p JOIN artists a ON a.id = p.artist_id WHERE p.status = 'requested' ORDER BY p.created_at");
  const history = all<any>("SELECT p.*, a.name FROM payouts p JOIN artists a ON a.id = p.artist_id WHERE p.status != 'requested' ORDER BY p.processed_at DESC LIMIT 50");
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Money</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Artist payouts</h1></div></div>
      <div className="notice" style={{ marginBottom: 24 }}><span className="tag" style={{ marginRight: 8 }}>Simulated</span>Marking a payout as paid records it and updates the artist's balance, but doesn't move money. Connect Flutterwave Transfers (mobile money) or Stripe Connect (bank) to automate transfers — the request and ledger model already matches theirs.</div>

      <h2 className="display d-s" style={{ marginBottom: 14 }}>Waiting <span className="muted">({requested.length})</span></h2>
      {requested.length === 0 ? <div className="empty muted" style={{ padding: 40 }}>No payout requests.</div> : (
        <div className="panel table-wrap"><table className="table">
          <thead><tr><th>Artist</th><th>To</th><th className="hide-s">Requested</th><th style={{ textAlign: "right" }}>Amount</th><th className="hide-s" style={{ textAlign: "right" }}>Still available</th><th></th></tr></thead>
          <tbody>{requested.map((p) => {
            const b = balance(p.artist_id);
            return (
              <tr key={p.id}><td style={{ fontWeight: 500 }}>{p.name}</td><td className="small">{p.destination}<div className="muted">{p.method === "mobile_money" ? "Mobile money" : "Bank"}</div></td>
                <td className="small muted hide-s">{date(p.created_at, { day: "numeric", month: "short" })}</td><td className="num" style={{ textAlign: "right" }}>{money(p.amount_cents)}</td>
                <td className="num muted hide-s" style={{ textAlign: "right" }}>{money(b.available)}</td>
                <td><div className="actions"><AdminAction action="payout.paid" id={p.id} label="Mark paid" tone="primary" prompt="Transfer reference (leave blank to generate one):" done="Payout marked paid" />
                  <AdminAction action="payout.reject" id={p.id} label="Reject" tone="link" prompt="Reason:" done="Payout rejected" /></div></td></tr>
            );
          })}</tbody>
        </table></div>
      )}

      <h2 className="display d-s" style={{ margin: "48px 0 14px" }}>History</h2>
      <div className="panel table-wrap"><table className="table">
        <thead><tr><th>Artist</th><th>Status</th><th className="hide-s">Reference</th><th className="hide-s">Processed</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
        <tbody>{history.map((p) => (
          <tr key={p.id}><td>{p.name}</td><td><span className={`status ${p.status}`}>{p.status === "paid" ? "Paid" : "Rejected"}</span></td>
            <td className="small muted hide-s">{p.reference}</td><td className="small muted hide-s">{p.processed_at ? date(p.processed_at, { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
            <td className="num" style={{ textAlign: "right" }}>{money(p.amount_cents)}</td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
