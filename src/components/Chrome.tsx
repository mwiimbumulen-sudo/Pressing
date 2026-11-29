"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart, useMoney } from "./AppProvider";
import { Bag, Close, Compass, Home, Library, Search, User } from "./icons";

export function Nav({ user }: { user: { name: string; role: string } | null }) {
  const path = usePathname();
  const router = useRouter();
  const cart = useCart();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 12);
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  if (path.startsWith("/dashboard") || path.startsWith("/admin")) return null;
  const home = user ? (user.role === "admin" ? "/admin" : user.role === "artist" ? "/dashboard" : "/library") : "/login";
  const solid = !["/", ""].includes(path) && !path.startsWith("/artist/");
  const cur = (h: string) => (path === h || (h !== "/" && path.startsWith(h)) ? "page" : undefined);

  return (
    <>
      <header className={`nav ${scrolled ? "scrolled" : ""} ${solid ? "solid" : ""}`}>
        <div className="wrap nav-in">
          <Link href="/" className="wordmark" aria-label="Pressing home"><i />PRESSING</Link>
          <nav className="nav-links" aria-label="Main">
            <Link href="/discover" aria-current={cur("/discover")}>Discover</Link>
            <Link href="/artists" aria-current={cur("/artists")}>Artists</Link>
            <Link href="/discover?exclusive=1">Exclusives</Link>
            {user?.role === "admin" ? <Link href="/admin">Admin</Link> : user?.role === "artist" ? <Link href="/dashboard">Dashboard</Link> : <Link href="/sell" aria-current={cur("/sell")}>For artists</Link>}
          </nav>
          <div className="nav-right">
            <span className="nav-hide-m"><CurrencySwitch compact /></span>
            <form className="nav-search" role="search" onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get("q"); router.push(`/discover?q=${encodeURIComponent(String(q || ""))}`); }}>
              <Search size={16} /><input name="q" placeholder="Search artists, albums, songs" aria-label="Search" />
            </form>
            <Link href="/library" className="icon-btn nav-hide-m" aria-label="Your library" title="Library"><Library /></Link>
            <Link href={home} className="icon-btn nav-hide-m" aria-label={user ? `Account: ${user.name}` : "Sign in"} title={user ? user.name : "Sign in"}><User /></Link>
            <button className="icon-btn" style={{ position: "relative" }} onClick={() => cart.setOpen(true)} aria-label={`Bag, ${cart.lines.length} items`}>
              <Bag />{cart.lines.length > 0 && <span className="bag-count">{cart.lines.length}</span>}
            </button>
          </div>
        </div>
      </header>
      <nav className="tabbar" aria-label="App">
        <Link href="/" aria-current={path === "/" ? "page" : undefined}><Home size={22} />Home</Link>
        <Link href="/discover" aria-current={cur("/discover")}><Compass size={22} />Discover</Link>
        <Link href="/discover?focus=search" aria-current={undefined}><Search size={22} />Search</Link>
        <Link href="/library" aria-current={cur("/library")}><Library size={22} />Library</Link>
        <Link href={home} aria-current={cur("/login")}><User size={22} />{user ? "Account" : "Sign in"}</Link>
      </nav>
      <BagDrawer />
    </>
  );
}

/** Lets any visitor switch between US dollars and Zambian Kwacha. */
export function CurrencySwitch({ compact }: { compact?: boolean }) {
  const m = useMoney();
  return (
    <div className={`cur-switch ${compact ? "compact" : ""}`} role="group" aria-label="Currency">
      {(["USD", "ZMW"] as const).map((c) => (
        <button key={c} type="button" aria-pressed={m.cur.code === c} className={m.cur.code === c ? "on" : ""} onClick={() => m.setCode(c)} title={c === "ZMW" ? "Zambian Kwacha" : "US dollars"}>
          {c === "ZMW" ? "K ZMW" : "$ USD"}
        </button>
      ))}
    </div>
  );
}

function BagDrawer() {
  const cart = useCart();
  const m = useMoney();
  const router = useRouter();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && cart.setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [cart]);
  return (
    <>
      <div className={`scrim ${cart.open ? "open" : ""}`} onClick={() => cart.setOpen(false)} />
      <aside className={`drawer ${cart.open ? "open" : ""}`} aria-label="Your bag" aria-hidden={!cart.open} inert={!cart.open || undefined}>
        <header>
          <div><div className="d-s display">Your bag</div><div className="small muted">{cart.lines.length} {cart.lines.length === 1 ? "item" : "items"}</div></div>
          <button className="icon-btn" onClick={() => cart.setOpen(false)} aria-label="Close bag"><Close /></button>
        </header>
        <div className="body">
          {cart.lines.length === 0 ? (
            <div style={{ padding: "60px 0", textAlign: "center" }}>
              <p className="display d-s" style={{ marginBottom: 12 }}>Nothing here yet.</p>
              <p className="muted small">Find something you want to keep forever.</p>
              <Link className="btn btn-ghost btn-sm" href="/discover" onClick={() => cart.setOpen(false)} style={{ marginTop: 16 }}>Discover music</Link>
            </div>
          ) : cart.lines.map((l) => (
            <div className="line" key={l.key}>
              <Link href={`/release/${l.releaseSlug}`} onClick={() => cart.setOpen(false)} className="art"><img src={l.art} alt="" /></Link>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500 }}>{l.title}</div>
                <div className="small muted">{l.artist} · {l.label}</div>
                <button className="small muted link" onClick={() => cart.remove(l.key)} style={{ marginTop: 4 }}>Remove</button>
              </div>
              <div className="price num">{m.fmt(l.amountCents ?? l.priceCents)}</div>
            </div>
          ))}
        </div>
        {cart.lines.length > 0 && (
          <footer>
            <div className="total" style={{ paddingTop: 0 }}><span className="muted">Total</span><b className="num" style={{ fontSize: 32 }}>{m.fmtLocal(cart.lines.reduce((s, l) => s + m.local(l.amountCents ?? l.priceCents), 0))}</b></div>
            <button className="btn btn-signal btn-lg btn-block" onClick={() => { cart.setOpen(false); router.push("/checkout"); }}>Checkout — no account needed</button>
            <p className="small muted" style={{ margin: 0, textAlign: "center" }}>90% of every sale goes straight to the artist.</p>
          </footer>
        )}
      </aside>
    </>
  );
}

export function Footer() {
  const path = usePathname();
  if (path.startsWith("/dashboard") || path.startsWith("/admin")) return null;
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <Link href="/" className="wordmark"><i />PRESSING</Link>
            <p style={{ maxWidth: 360, marginTop: 18 }}>A record store for the internet. Independent artists sell their music directly to the people who love it, and keep 90% of every sale.</p>
          </div>
          <div><h4>Listen</h4><ul><li><Link href="/discover">Discover</Link></li><li><Link href="/discover?sort=new">New releases</Link></li><li><Link href="/discover?sort=best">Best sellers</Link></li><li><Link href="/discover?exclusive=1">Exclusives</Link></li></ul></div>
          <div><h4>Artists</h4><ul><li><Link href="/sell">Sell your music</Link></li><li><Link href="/signup?role=artist">Create a store</Link></li><li><Link href="/dashboard">Artist dashboard</Link></li><li><Link href="/artists">All artists</Link></li></ul></div>
          <div><h4>Your music</h4><ul><li><Link href="/library">Library</Link></li><li><Link href="/library?tab=orders">Orders & receipts</Link></li><li><Link href="/login">Sign in</Link></li></ul></div>
        </div>
        <div className="row small muted" style={{ marginTop: 56, justifyContent: "space-between" }}>
          <span className="row" style={{ gap: 14 }}>© {new Date().getFullYear()} Pressing. Card, mobile money and bank payments. <CurrencySwitch /></span>
          <span>Made for independent music.</span>
        </div>
      </div>
    </footer>
  );
}
