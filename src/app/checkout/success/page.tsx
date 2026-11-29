import { chargedLabel } from "@/lib/currency-server";
import Link from "next/link";
import { BundleButtons } from "@/components/Downloads";
import PendingPoll from "@/components/PendingPoll";
import { all, one } from "@/lib/db";
import { money } from "@/lib/format";
import { libraryCustomer } from "@/lib/library";
import { artUrl } from "@/lib/media";

export const dynamic = "force-dynamic";
export const metadata = { title: "Thank you", robots: { index: false } };

export default async function Success({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { order: orderId } = await searchParams;
  const order = one<any>("SELECT * FROM orders WHERE id = ?", orderId ?? "");
  const customer = await libraryCustomer();
  if (!order) return <div className="wrap success-hero"><h1 className="display d-l">Order not found.</h1><Link className="btn btn-ghost" href="/library">Go to my library</Link></div>;

  if (order.status === "pending")
    return (
      <div className="wrap success-hero" style={{ minHeight: "70vh" }}>
        <span className="eyebrow"><span className="dot" />Order {order.number}</span>
        <h1 className="display d-l" style={{ margin: "20px 0" }}>Confirming your payment…</h1>
        <p className="lede" style={{ margin: "0 auto" }}>This usually takes a few seconds. Mobile money can take up to a minute while you approve the prompt on your phone.</p>
        <PendingPoll orderId={order.id} />
      </div>
    );

  if (order.status !== "paid")
    return (
      <div className="wrap success-hero" style={{ minHeight: "70vh" }}>
        <h1 className="display d-l">Payment didn't go through.</h1>
        <p className="lede" style={{ margin: "16px auto 28px" }}>You haven't been charged. Your music is still waiting.</p>
        <Link className="btn btn-primary" href="/discover">Back to the store</Link>
      </div>
    );

  const canAccess = customer?.id === order.customer_id;
  const items = all<any>(
    `SELECT e.id AS ent, r.id, r.slug, r.title, r.artwork, a.name AS artist, oi.unit_cents, COALESCE(ed.name, 'Single track') AS edition, t.title AS track
     FROM entitlements e JOIN releases r ON r.id = e.release_id JOIN artists a ON a.id = r.artist_id
     JOIN order_items oi ON oi.order_id = e.order_id AND oi.release_id = e.release_id AND COALESCE(oi.edition_id,'') = COALESCE(e.edition_id,'') AND COALESCE(oi.track_id,'') = COALESCE(e.track_id,'')
     LEFT JOIN editions ed ON ed.id = e.edition_id LEFT JOIN tracks t ON t.id = e.track_id WHERE e.order_id = ?`, order.id);

  return (
    <div className="wrap" style={{ paddingBottom: 120 }}>
      <div className="success-hero">
        <div className="stack-art">{items.slice(0, 3).map((i) => <div key={i.ent} className="art"><img src={artUrl(i)} alt="" /></div>)}</div>
        <span className="eyebrow"><span className="dot" />Order {order.number} · {order.total_cents === 0 ? "Free" : chargedLabel(order.id, order.total_cents).label}</span>
        <h1 className="display d-xl" style={{ margin: "18px 0" }}>The music is yours.</h1>
        <p className="lede" style={{ margin: "0 auto" }}>Thank you for supporting independent music. A receipt and your library link are on their way to <strong>{order.email}</strong>.</p>
      </div>

      {canAccess ? (
        <div className="stack" style={{ maxWidth: 860, margin: "0 auto" }}>
          {items.map((i) => (
            <div className="dl-card" key={i.ent}>
              <div className="art"><img src={artUrl(i)} alt="" /></div>
              <div style={{ minWidth: 0 }}>
                <div className="meta">{i.artist} · {i.edition}</div>
                <div className="display d-s" style={{ margin: "4px 0 14px" }}>{i.track ?? i.title}</div>
                <BundleButtons entitlementId={i.ent} />
                <Link href={`/library/${i.slug}`} className="small link muted" style={{ display: "inline-block", marginTop: 12 }}>Individual files, extras & full-length player →</Link>
              </div>
            </div>
          ))}
          <div className="row" style={{ justifyContent: "center", marginTop: 32 }}>
            <Link href="/library" className="btn btn-ghost">Open my library</Link>
            <Link href="/signup" className="btn btn-ghost">Save to an account (optional)</Link>
          </div>
          <p className="small muted" style={{ textAlign: "center" }}>Your library works on any device using the link in your email — no account required.</p>
        </div>
      ) : (
        <div className="notice" style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          For your security, downloads open from the browser you paid in, or via the link we emailed to {order.email}. <Link className="link" href="/library">Request a new link</Link>.
        </div>
      )}
    </div>
  );
}
