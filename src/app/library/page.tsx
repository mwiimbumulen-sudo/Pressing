import Link from "next/link";
import { chargedLabel } from "@/lib/currency-server";
import { Price } from "@/components/AppProvider";
import LibraryAccess from "@/components/LibraryAccess";
import { Down } from "@/components/icons";
import { all } from "@/lib/db";
import { date, money } from "@/lib/format";
import { currentUser } from "@/lib/auth";
import { libraryCustomer } from "@/lib/library";
import { artUrl, portraitUrl } from "@/lib/media";
import WishlistButton from "@/components/WishlistButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your library", robots: { index: false } };

const TABS = [["collection", "Collection"], ["orders", "Orders & receipts"], ["downloads", "Download history"], ["following", "Following"], ["wishlist", "Wishlist"]] as const;

export default async function Library({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const customer = await libraryCustomer();
  const user = await currentUser();
  if (!customer) return <LibraryAccess expired={!!sp.expired} signedIn={!!user} />;
  const tab = TABS.some(([t]) => t === sp.tab) ? sp.tab! : "collection";

  const owned = all<any>(
    `SELECT r.id, r.slug, r.title, r.type, r.artwork, a.name AS artist, a.slug AS artist_slug, MAX(o.paid_at) AS bought,
       GROUP_CONCAT(DISTINCT COALESCE(ed.name, 'Track: ' || t.title)) AS editions, COUNT(DISTINCT e.track_id) AS single_tracks, SUM(e.track_id IS NULL) AS full_editions
     FROM entitlements e JOIN orders o ON o.id = e.order_id AND o.status = 'paid' JOIN releases r ON r.id = e.release_id JOIN artists a ON a.id = r.artist_id
     LEFT JOIN editions ed ON ed.id = e.edition_id LEFT JOIN tracks t ON t.id = e.track_id
     WHERE e.customer_id = ? GROUP BY r.id ORDER BY bought DESC`, customer.id);
  const albums = owned.filter((r) => r.full_editions > 0 && r.type !== "single");
  const singles = owned.filter((r) => !(r.full_editions > 0 && r.type !== "single"));

  return (
    <div className="wrap page-top" style={{ paddingBottom: 120 }}>
      <span className="eyebrow">{customer.email}</span>
      <h1 className="display d-xl" style={{ margin: "12px 0 0" }}>Your library</h1>
      <p className="muted">{owned.length} {owned.length === 1 ? "release" : "releases"} you own, forever. {!user && <><Link href="/signup" className="link">Create an account</Link> to keep them in one place across devices.</>}</p>
      <nav className="tabs" aria-label="Library sections">
        {TABS.map(([t, l]) => <Link key={t} href={`/library?tab=${t}`} aria-current={tab === t ? "page" : undefined}>{l}</Link>)}
      </nav>

      {tab === "collection" && (owned.length === 0 ? (
        <div className="empty"><p className="display d-s">No music yet.</p><Link className="btn btn-primary" href="/discover">Find something to keep</Link></div>
      ) : (
        <>
          {[["Albums & EPs", albums], ["Singles & tracks", singles]].map(([h, list]: any) => list.length > 0 && (
            <section key={h} style={{ marginBottom: 64 }}>
              <h2 className="display d-m" style={{ marginBottom: 24 }}>{h}</h2>
              <div className="grid-cards">
                {list.map((r: any) => (
                  <Link key={r.id} href={`/library/${r.slug}`} className="card">
                    <div className="art"><img src={artUrl(r)} alt={`${r.title} cover art`} loading="lazy" /></div>
                    <div className="card-body">
                      <span className="meta">{r.editions}</span>
                      <span className="card-title">{r.title}</span>
                      <span className="card-artist">{r.artist}</span>
                      <span className="small muted row" style={{ gap: 6, marginTop: 6 }}><Down size={14} /> Download · Play full</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </>
      ))}

      {tab === "orders" && <Orders customerId={customer.id} />}
      {tab === "downloads" && <History customerId={customer.id} />}
      {tab === "following" && <Following customerId={customer.id} />}
      {tab === "wishlist" && <Wishlist customerId={customer.id} />}
    </div>
  );
}

function Orders({ customerId }: { customerId: string }) {
  const orders = all<any>(`SELECT o.*, (SELECT GROUP_CONCAT(title, ' · ') FROM order_items WHERE order_id = o.id) AS items FROM orders o WHERE customer_id = ? AND status IN ('paid','refunded') ORDER BY paid_at DESC`, customerId);
  if (!orders.length) return <div className="empty muted">No orders yet.</div>;
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th></th></tr></thead>
      <tbody>{orders.map((o) => (
        <tr key={o.id}><td className="num">{o.number}</td><td className="muted">{date(o.paid_at)}</td><td>{o.items}</td><td className="num">{o.total_cents === 0 ? "Free" : chargedLabel(o.id, o.total_cents).label}</td>
          <td><Link className="link small" href={`/library/receipt/${o.id}`}>Receipt</Link></td></tr>
      ))}</tbody>
    </table></div>
  );
}

function History({ customerId }: { customerId: string }) {
  const rows = all<any>(`SELECT d.created_at, d.bundle, f.label, f.format, r.title FROM downloads d JOIN entitlements e ON e.id = d.entitlement_id
    JOIN releases r ON r.id = e.release_id LEFT JOIN files f ON f.id = d.file_id WHERE e.customer_id = ? ORDER BY d.created_at DESC LIMIT 100`, customerId);
  if (!rows.length) return <div className="empty muted">You haven't downloaded anything yet.</div>;
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>When</th><th>Release</th><th>File</th></tr></thead>
      <tbody>{rows.map((d, i) => (
        <tr key={i}><td className="muted">{date(d.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td><td>{d.title}</td>
          <td>{d.bundle ? <span className="fmt">{d.bundle.replace("zip:", "ZIP · ")}</span> : <>{d.label} <span className="fmt">{d.format}</span></>}</td></tr>
      ))}</tbody>
    </table></div>
  );
}

function Following({ customerId }: { customerId: string }) {
  const artists = all<any>("SELECT a.* FROM follows f JOIN artists a ON a.id = f.artist_id WHERE f.customer_id = ? ORDER BY f.created_at DESC", customerId);
  if (!artists.length) return <div className="empty muted">Follow artists from their storefront to hear when they release new music.</div>;
  return (
    <div className="grid-cards">{artists.map((a) => (
      <Link key={a.id} href={`/artist/${a.slug}`} className="card"><div className="portrait"><img src={portraitUrl(a)} alt="" /></div>
        <div className="card-body"><span className="card-title">{a.name}</span><span className="small muted">{a.location}</span></div></Link>
    ))}</div>
  );
}

function Wishlist({ customerId }: { customerId: string }) {
  const rows = all<any>(`SELECT r.id, r.slug, r.title, r.artwork, a.name AS artist, (SELECT MIN(price_cents) FROM editions WHERE release_id = r.id) AS price
    FROM wishlist w JOIN releases r ON r.id = w.release_id JOIN artists a ON a.id = r.artist_id WHERE w.customer_id = ? ORDER BY w.created_at DESC`, customerId);
  if (!rows.length) return <div className="empty muted">Tap the heart on any release to save it for later.</div>;
  return (
    <div className="grid-cards">{rows.map((r) => (
      <div key={r.id} className="card">
        <Link href={`/release/${r.slug}`} className="art"><img src={artUrl(r)} alt="" /></Link>
        <div className="card-body"><span className="card-title">{r.title}</span><span className="card-artist">{r.artist}</span>
          <div className="card-foot"><Link href={`/release/${r.slug}`} className="btn btn-ghost btn-xs">Buy from <Price cents={r.price} /></Link><WishlistButton releaseId={r.id} saved /></div></div>
      </div>
    ))}</div>
  );
}
