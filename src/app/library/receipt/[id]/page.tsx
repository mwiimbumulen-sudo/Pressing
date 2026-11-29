import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { all, one } from "@/lib/db";
import { date, moneyExact } from "@/lib/format";
import { libraryCustomer } from "@/lib/library";
import { chargedLabel } from "@/lib/currency-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Receipt", robots: { index: false } };

export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const customer = await libraryCustomer();
  const o = one<any>("SELECT * FROM orders WHERE id = ?", (await params).id);
  if (!o || !customer || o.customer_id !== customer.id) notFound();
  const items = all<any>("SELECT oi.*, a.name AS artist FROM order_items oi JOIN artists a ON a.id = oi.artist_id WHERE order_id = ?", o.id);
  return (
    <div className="wrap page-top" style={{ maxWidth: 760, paddingBottom: 120 }}>
      <div className="paper" style={{ padding: "clamp(24px, 5vw, 56px)", borderRadius: 18 }}>
        <div className="row" style={{ justifyContent: "space-between" }}><span className="wordmark"><i />PRESSING</span><span className="meta">Receipt</span></div>
        <h1 className="display d-m" style={{ margin: "36px 0 8px" }}>Order {o.number}</h1>
        <p className="muted" style={{ margin: 0 }}>{date(o.paid_at)} · {o.email} · Paid via {o.provider === "seed" ? "card" : o.provider}{o.status === "refunded" ? " · REFUNDED" : ""}</p>
        <table className="table" style={{ marginTop: 32 }}>
          <thead><tr><th>Item</th><th>Artist</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
          <tbody>{items.map((i) => <tr key={i.id}><td>{i.title}<div className="small muted">{i.format.toUpperCase().replace(/\+/g, " + ")}</div></td><td>{i.artist}</td><td className="num" style={{ textAlign: "right" }}>{moneyExact(i.unit_cents)}</td></tr>)}</tbody>
        </table>
        {(() => {
          const c = chargedLabel(o.id, o.total_cents);
          return c.local
            ? <div className="total"><span>Total paid ({c.code})</span><span className="row" style={{ gap: 12, alignItems: "baseline" }}><span className="small muted">≈ {moneyExact(o.total_cents)}</span><b className="num">{c.label}</b></span></div>
            : <div className="total"><span>Total paid (USD)</span><b className="num">{moneyExact(o.total_cents)}</b></div>;
        })()}
        <div className="breakdown" style={{ marginTop: 24 }}>
          <div><span>Paid to artists</span><span className="num">{moneyExact(items.reduce((s, i) => s + i.artist_cents, 0))}</span></div>
          <div><span>Platform commission</span><span className="num">{moneyExact(items.reduce((s, i) => s + i.unit_cents - i.artist_cents, 0))}{items[0] ? ` (${items[0].commission_bps / 100}%)` : ""}</span></div>
        </div>
        <p className="small muted" style={{ marginTop: 20 }}>Digital goods, delivered instantly.</p>
      </div>
      <div className="row" style={{ marginTop: 20 }}><PrintButton /></div>
    </div>
  );
}
