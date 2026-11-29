import { notFound } from "next/navigation";
import { config } from "@/lib/config";
import { one } from "@/lib/db";
import { chargedLabel } from "@/lib/currency-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sandbox payment", robots: { index: false } };

// A stand-in for the provider's hosted payment page. Development only.
export default async function Sandbox({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (!config.sandboxPayments) notFound();
  const sp = await searchParams;
  const o = one<any>("SELECT id, number, email, total_cents, status FROM orders WHERE id = ? AND provider = 'sandbox'", sp.order);
  if (!o) notFound();
  const mm = sp.method === "mobile_money";
  return (
    <div className="gateway">
      <header><span>SANDBOX · NO REAL MONEY MOVES</span></header>
      <form className="gw-body" method="post" action="/api/payments/sandbox">
        <input type="hidden" name="order" value={o.id} />
        <div>
          <div style={{ fontSize: 13, color: "#666" }}>Pay Pressing · {o.number}</div>
          <div style={{ fontSize: 40, fontFamily: "var(--serif)" }}>{chargedLabel(o.id, o.total_cents).label}</div>
          <div style={{ fontSize: 13, color: "#666" }}>{o.email}</div>
        </div>
        {o.status !== "pending" ? <p>This order is already {o.status}.</p> : (
          <>
            {mm ? (
              <div className="field"><label style={{ color: "#444" }}>Mobile money number</label><input className="input" defaultValue="+260 97 000 0000" /><span style={{ fontSize: 12, color: "#777" }}>In production you'd approve a prompt on your phone.</span></div>
            ) : sp.method === "bank" ? (
              <div className="field"><label style={{ color: "#444" }}>USSD</label><input className="input" defaultValue="*737*000*1234#" readOnly /></div>
            ) : (
              <div className="field"><label style={{ color: "#444" }}>Test card</label><input className="input" defaultValue="4242 4242 4242 4242" readOnly /></div>
            )}
            <button name="outcome" value="approve" className="btn btn-primary btn-lg" style={{ background: "#111", color: "#fff" }}>Simulate successful payment</button>
            <button name="outcome" value="decline" className="btn btn-ghost" style={{ borderColor: "#ccc", color: "#333" }}>Simulate declined payment</button>
          </>
        )}
        <p style={{ fontSize: 12, color: "#888", margin: 0 }}>This page replaces the Stripe / Paystack / Flutterwave hosted page while no keys are configured. It cannot be enabled in production.</p>
      </form>
    </div>
  );
}
