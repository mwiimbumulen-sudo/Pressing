import { adminPage } from "@/lib/auth";
import { flag } from "@/lib/countries";
import { all, one } from "@/lib/db";
import { date, money } from "@/lib/format";

export default async function AdminCustomers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await adminPage();
  const { q = "" } = await searchParams;
  const rows = all<any>(`SELECT c.*, u.id AS has_account,
      COUNT(DISTINCT CASE WHEN o.status='paid' THEN o.id END) orders,
      COALESCE(SUM(CASE WHEN o.status='paid' THEN o.total_cents END),0) spend,
      MAX(o.paid_at) last_order,
      (SELECT COUNT(*) FROM follows f WHERE f.customer_id = c.id) follows
    FROM customers c LEFT JOIN users u ON u.id = c.user_id LEFT JOIN orders o ON o.customer_id = c.id
    WHERE (? = '' OR c.email LIKE ? OR c.name LIKE ?) GROUP BY c.id ORDER BY spend DESC LIMIT 200`, q, `%${q}%`, `%${q}%`);
  const t = one<any>("SELECT COUNT(*) n, SUM(user_id IS NOT NULL) accounts, SUM(marketing_opt_in) optin FROM customers")!;
  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">People</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Customers</h1></div></div>
      <div className="kpis" style={{ marginBottom: 12 }}>
        <div className="kpi"><span className="meta">Customers</span><span className="v num">{t.n}</span><span className="d">Anyone who bought or followed</span></div>
        <div className="kpi"><span className="meta">With accounts</span><span className="v num">{t.accounts}</span><span className="d">The rest bought as guests</span></div>
        <div className="kpi"><span className="meta">Mailing list</span><span className="v num">{t.optin}</span><span className="d">Opted in to artist updates</span></div>
        <div className="kpi"><span className="meta">Average spend</span><span className="v num">{money(Math.round(rows.reduce((s, r) => s + r.spend, 0) / Math.max(1, rows.filter((r) => r.orders).length)))}</span><span className="d">Per paying customer</span></div>
      </div>
      <div className="admin-toolbar"><form style={{ marginLeft: 0 }}><input name="q" defaultValue={q} placeholder="Search email or name" aria-label="Search customers" /></form></div>
      <div className="panel table-wrap">
        <table className="table">
          <thead><tr><th>Customer</th><th>Orders</th><th>Spent</th><th className="hide-s">Last order</th><th className="hide-s">Account</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}>
              <td><div style={{ fontWeight: 500 }}>{c.name ?? "—"}</div><div className="small muted">{flag(c.country)} {c.email}</div></td>
              <td className="num">{c.orders}</td><td className="num">{money(c.spend)}</td>
              <td className="small muted hide-s">{c.last_order ? date(c.last_order, { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
              <td className="small hide-s">{c.has_account ? "Account" : <span className="muted">Guest</span>}{c.follows ? <span className="muted"> · follows {c.follows}</span> : null}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
