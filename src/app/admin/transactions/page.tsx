import { adminPage } from "@/lib/auth";
import Link from "next/link";
import AdminAction from "@/components/AdminAction";
import { countryName } from "@/lib/countries";
import { all, one } from "@/lib/db";
import { date, money } from "@/lib/format";

const FILTERS = [["", "All"], ["paid", "Paid"], ["pending", "Pending"], ["refunded", "Refunded"], ["failed", "Failed"], ["free", "Free downloads"]] as const;
const PROVIDER: Record<string, string> = { seed: "Card (sample data)", sandbox: "Sandbox", free: "Free", stripe: "Stripe", paystack: "Paystack", flutterwave: "Flutterwave" };

export default async function Transactions({ searchParams }: { searchParams: Promise<{ filter?: string; q?: string }> }) {
  await adminPage();
  const { filter = "", q = "" } = await searchParams;
  const where = ["1=1"]; const p: unknown[] = [];
  if (["paid", "pending", "refunded", "failed"].includes(filter)) { where.push("o.status = ?"); p.push(filter); }
  if (filter === "free") where.push("o.total_cents = 0");
  if (q) { where.push("(o.number LIKE ? OR o.email LIKE ?)"); p.push(`%${q}%`, `%${q}%`); }
  const rows = all<any>(`SELECT o.*, SUM(oi.unit_cents - oi.artist_cents) commission, GROUP_CONCAT(oi.title, ' · ') items, GROUP_CONCAT(DISTINCT a.name) artists
    FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN artists a ON a.id = oi.artist_id WHERE ${where.join(" AND ")}
    GROUP BY o.id ORDER BY o.created_at DESC LIMIT 150`, ...p);
  const sum = one<any>(`SELECT COUNT(*) n, COALESCE(SUM(total_cents),0) v FROM orders WHERE status = 'refunded'`)!;

  return (
    <>
      <div className="dash-head"><div><span className="eyebrow">Money</span><h1 className="display d-l" style={{ margin: "8px 0 0" }}>Transactions</h1></div>
        <span className="small muted">{sum.n} refunds totalling {money(sum.v)}</span></div>
      <div className="admin-toolbar">
        {FILTERS.map(([f, l]) => <Link key={f} href={`/admin/transactions${f ? `?filter=${f}` : ""}`} className={`chip ${filter === f ? "on" : ""}`}>{l}</Link>)}
        <form><input name="q" defaultValue={q} placeholder="Order number or email" aria-label="Search orders" />{filter && <input type="hidden" name="filter" value={filter} />}</form>
      </div>
      <div className="panel table-wrap">
        <table className="table">
          <thead><tr><th>Order</th><th>Items</th><th className="hide-s">Payment</th><th style={{ textAlign: "right" }}>Total</th><th className="hide-s" style={{ textAlign: "right" }}>Commission</th><th>Status</th><th></th></tr></thead>
          <tbody>{rows.map((o) => (
            <tr key={o.id}>
              <td><div className="num" style={{ fontWeight: 500 }}>{o.number}</div><div className="small muted">{date(o.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div><div className="small muted">{o.email}</div></td>
              <td className="small" style={{ maxWidth: 300 }}>{o.items}<div className="muted">{o.artists}{o.country ? ` · ${countryName(o.country)}` : ""}</div></td>
              <td className="small muted hide-s">{PROVIDER[o.provider] ?? o.provider}</td>
              <td className="num" style={{ textAlign: "right" }}>{o.total_cents === 0 ? "Free" : money(o.total_cents)}</td>
              <td className="num muted hide-s" style={{ textAlign: "right" }}>{money(o.commission)}</td>
              <td><span className={`status ${o.status === "paid" ? "paid" : o.status === "pending" ? "pending" : "rejected"}`}>{o.status[0].toUpperCase() + o.status.slice(1)}</span></td>
              <td>{o.status === "paid" && o.total_cents > 0 && <AdminAction action="order.refund" id={o.id} label="Refund" tone="link"
                confirm={`Refund ${o.number}? Downloads stop working and the sale is removed from the artist's earnings. Return the money in your payment provider's dashboard (refunds aren't sent automatically yet).`} done="Order refunded" />}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
