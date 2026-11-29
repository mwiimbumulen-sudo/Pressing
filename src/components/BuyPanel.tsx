"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart, useMoney } from "./AppProvider";
import { Bolt, Lock, Phone } from "./icons";
import Breakdown from "./Breakdown";

type Ed = { id: string; code: string; name: string; price_cents: number; pwyw: boolean; includes: string[]; formats: string[]; limit: number | null; sold: number };

export default function BuyPanel({ release, editions, supporters, commissionBps }: {
  release: { id: string; slug: string; title: string; artist: string; art: string }; editions: Ed[]; supporters: number; commissionBps: number;
}) {
  const cart = useCart();
  const m = useMoney();
  const router = useRouter();
  const available = editions.filter((e) => e.limit == null || e.sold < e.limit);
  const initial = available.find((e) => e.code === "deluxe") ?? available[0];
  const [sel, setSel] = useState(initial?.id);
  const [amount, setAmount] = useState<Record<string, string>>({});
  const [showBar, setShowBar] = useState(false);
  const btnRef = useRef<HTMLDivElement>(null);
  const ed = editions.find((e) => e.id === sel);
  const raw = ed ? m.toUsd(Math.round(parseFloat(amount[ed.id] ?? "") * 100)) : NaN;
  const price = ed ? (ed.pwyw && raw >= ed.price_cents ? raw : ed.price_cents) : 0;
  const tooLow = ed?.pwyw && amount[ed.id] && raw < ed.price_cents;

  // Sticky mobile buy bar appears once the main button scrolls away
  useEffect(() => {
    const el = btnRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const add = (go: boolean) => {
    if (!ed) return;
    cart.add({ releaseId: release.id, editionId: ed.id, amountCents: price !== ed.price_cents ? price : undefined, title: release.title, artist: release.artist, art: release.art, label: ed.name, priceCents: ed.price_cents, releaseSlug: release.slug }, { open: !go });
    if (go) router.push("/checkout");
  };

  if (!editions.length) return null;
  return (
    <>
      <fieldset className="editions" style={{ border: 0, padding: 0 }}>
        <legend className="meta" style={{ marginBottom: 12 }}>Choose your edition</legend>
        {editions.map((e) => {
          const soldOut = e.limit != null && e.sold >= e.limit;
          const left = e.limit != null ? e.limit - e.sold : null;
          return (
            <label key={e.id} className={`edition ${sel === e.id ? "on" : ""} ${soldOut ? "soldout" : ""}`}>
              <input type="radio" name="edition" checked={sel === e.id} onChange={() => setSel(e.id)} disabled={soldOut} />
              <div>
                <h3>{e.name}
                  {e.code === "deluxe" && <span className="tag">Most chosen</span>}
                  {left != null && <span className="tag tag-signal">{soldOut ? "Sold out" : `${left} of ${e.limit} left`}</span>}
                </h3>
                <div className="row" style={{ gap: 6, marginTop: 6 }}>{e.formats.map((f) => <span key={f} className="fmt">{f}</span>)}</div>
                <ul>{e.includes.map((i) => <li key={i}>{i}</li>)}</ul>
                {e.pwyw && sel === e.id && (
                  <div className="pwyw" onClick={(ev) => ev.preventDefault()}>
                    <span>Name your price</span>
                    <span>{m.cur.code === "ZMW" ? "K" : "$"}</span>
                    <input inputMode="decimal" placeholder={(m.local(e.price_cents) / 100).toFixed(m.cur.code === "ZMW" ? 0 : 2)} value={amount[e.id] ?? ""} onChange={(ev) => setAmount({ ...amount, [e.id]: ev.target.value.replace(/[^0-9.]/g, "") })} aria-label={`Your price in ${m.cur.code === "ZMW" ? "Kwacha" : "US dollars"}`} />
                    <span className="hint">{tooLow ? `Minimum ${m.fmt(e.price_cents)}` : "or more"}</span>
                  </div>
                )}
              </div>
              <div className="ep num">{e.price_cents === 0 ? "Free" : m.fmt(e.price_cents)}</div>
            </label>
          );
        })}
      </fieldset>
      <div className="buy-row" ref={btnRef}>
        <button className="btn btn-signal btn-lg" onClick={() => add(true)} disabled={!ed}>{price === 0 ? "Download free" : `Buy ${ed?.name.replace(" Edition", "")} — ${m.fmt(price)}`}</button>
        <button className="btn btn-ghost btn-lg" onClick={() => add(false)} disabled={!ed} aria-label="Add to bag">Add to bag</button>
      </div>
      {price > 0 && (
        <details className="split-details">
          <summary>Where your {m.fmt(price)} goes</summary>
          <Breakdown cents={m.local(price)} fmt={m.fmtLocal} bps={commissionBps} artist={release.artist} />
        </details>
      )}
      <div className="trust">
        <span><Bolt size={15} /> Instant download</span>
        <span><Phone size={15} /> Card or mobile money</span>
        <span><Lock size={15} /> No account needed</span>
        <span>♥ {supporters > 0 ? `${supporters} fans supported this` : "Be the first supporter"}</span>
      </div>
      <div className={`mobile-buy ${showBar ? "show" : ""}`}>
        <img src={release.art} alt="" width={44} height={44} style={{ borderRadius: 4 }} />
        <div style={{ flex: 1, minWidth: 0 }}><div className="small" style={{ fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{release.title}</div><div className="small muted">{ed?.name}</div></div>
        <button className="btn btn-signal btn-sm" onClick={() => add(true)}>{price === 0 ? "Get it free" : `Buy ${m.fmt(price)}`}</button>
      </div>
    </>
  );
}
