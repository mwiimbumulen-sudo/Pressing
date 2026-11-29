import { adminPage } from "@/lib/auth";
import SettingsForm from "@/components/SettingsForm";
import { all } from "@/lib/db";
import { date } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function AdminSettings() {
  await adminPage();
  const s = getSettings();
  const log = all<any>("SELECT l.*, u.name FROM audit_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT 15");
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Marketplace</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Commission & settings</h1></div></div>
      <SettingsForm initial={{ commissionBps: s.commissionBps, payoutHoldDays: s.payoutHoldDays, minPayoutCents: s.minPayoutCents, reviewUnverified: s.reviewUnverified, zmwPerUsd: s.zmwPerUsd }} />
      <div className="panel" style={{ marginTop: 12 }}>
        <h2>Admin activity</h2><span className="small muted">Every administrator action is logged</span>
        {log.length === 0 ? <p className="small muted">No actions yet.</p> : (
          <div className="table-wrap"><table className="table" style={{ marginTop: 12 }}>
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th className="hide-s">Target</th></tr></thead>
            <tbody>{log.map((l) => <tr key={l.id}><td className="small muted">{date(l.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td><td className="small">{l.name ?? "—"}</td><td><code className="small">{l.action}</code></td><td className="small muted hide-s">{l.target}</td></tr>)}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
