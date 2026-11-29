"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart, useMoney } from "./AppProvider";
import { CurrencySwitch } from "./Chrome";
import { Bank, Card, Lock, Phone } from "./icons";

type M = { method: "card" | "mobile_money" | "bank"; provider: string | null; sandbox: boolean; local: boolean };
const LABEL = {
  card: { t: "Card", d: "Visa, Mastercard, Verve, Apple & Google Pay", I: Card },
  mobile_money: { t: "Mobile money", d: "MTN MoMo, Airtel Money, Zamtel, M-Pesa", I: Phone },
  bank: { t: "Bank / USSD", d: "Bank transfer and USSD codes", I: Bank },
};
const COUNTRIES = ["ZM", "NG", "GH", "KE", "ZA", "UG", "TZ", "RW", "GB", "US", "CA", "DE", "FR", "NL", "AU", "Other"];
const countryName = (c: string) => { try { return c === "Other" ? "Somewhere else" : new Intl.DisplayNames(["en"], { type: "region" }).of(c); } catch { return c; } };

export default function CheckoutForm({ methodsBy, defaultEmail, defaultName, notice, commissionBps }: {
  methodsBy: Record<"USD" | "ZMW", M[]>; defaultEmail: string; defaultName: string; notice: string | null; commissionBps: number;
}) {
  const cart = useCart();
  const m = useMoney();
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState(defaultName);
  const [country, setCountry] = useState(m.cur.code === "ZMW" ? "ZM" : "");
  const [method, setMethod] = useState<M["method"]>(m.cur.code === "ZMW" ? "mobile_money" : "card");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(notice);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const pickCountry = (c: string) => {
    setCountry(c);
    if (["ZM", "KE", "GH", "UG", "TZ", "RW"].includes(c)) setMethod("mobile_money");
    if (c === "ZM" && m.cur.code !== "ZMW") m.setCode("ZMW"); // Zambian fans see and pay Kwacha
  };
  const methods = methodsBy[m.cur.code];
  const chosen = methods.find((x) => x.method === method);
  const anySandbox = methods.some((x) => x.sandbox);
  const isFree = ready && cart.totalCents === 0;

  // Amounts in the viewer's currency, summed line by line exactly as the server charges them.
  const localLines = cart.lines.map((l) => m.local(l.amountCents ?? l.priceCents));
  const total = localLines.reduce((a, b) => a + b, 0);
  const platform = localLines.reduce((s, c) => s + Math.round((c * commissionBps) / 10_000), 0);
  const usd = `$${(cart.totalCents / 100).toFixed(2)}`;
  // If the chosen provider can't charge Kwacha, the buyer is charged the USD price instead.
  const chargedInUsd = m.cur.code !== "USD" && !!chosen && !chosen.local;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name, country: country === "Other" ? null : country, method, currency: m.cur.code, lines: cart.lines.map((l) => ({ releaseId: l.releaseId, editionId: l.editionId, trackId: l.trackId, amountCents: l.amountCents })) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Something went wrong.");
      cart.clear();
      window.location.href = j.redirectUrl;
    } catch (e: any) {
      setErr(e.message); setBusy(false);
    }
  };

  if (ready && cart.lines.length === 0)
    return (
      <div className="wrap page-top" style={{ minHeight: "70vh", textAlign: "center", paddingTop: 180 }}>
        {err && <div className="notice warn" style={{ maxWidth: 520, margin: "0 auto 32px" }}>{err}</div>}
        <h1 className="display d-l">Your bag is empty.</h1>
        <p className="muted">Find something worth keeping.</p>
        <Link href="/discover" className="btn btn-primary" style={{ marginTop: 20 }}>Discover music</Link>
      </div>
    );

  return (
    <form className="wrap checkout" onSubmit={submit} style={{ paddingBottom: 120 }}>
      <div>
        <div className="steps"><b>Bag</b> — <b>Details & payment</b> — <span>Download</span></div>
        <h1 className="display d-l" style={{ margin: "18px 0 8px" }}>Almost yours.</h1>
        <p className="muted" style={{ marginTop: 0 }}>No account needed. We'll email your receipt and a link to your downloads.</p>
        {err && <div className="notice warn" role="alert" style={{ margin: "20px 0" }}>{err}</div>}

        <div className="stack" style={{ marginTop: 32 }}>
          <div className="field">
            <label htmlFor="email">Email for your downloads</label>
            <input id="email" className="input" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          <div className="grid-2">
            <div className="field"><label htmlFor="name">Name <span className="muted">(optional)</span></label><input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field"><label htmlFor="country">Country</label>
              <select id="country" className="select" value={country} onChange={(e) => pickCountry(e.target.value)} autoComplete="country">
                <option value="">Select…</option>{COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
              </select>
            </div>
          </div>
        </div>

        {isFree ? <p className="notice good" style={{ marginTop: 32 }}>Everything in your bag is free — no payment needed. We'll email your download link.</p> : <fieldset style={{ border: 0, padding: 0, margin: "36px 0 0" }}>
          <legend className="label" style={{ marginBottom: 10 }}>Pay with</legend>
          <div className="seg">
            {methods.map((x) => {
              const L = LABEL[x.method];
              return (
                <label key={x.method} style={{ opacity: x.provider ? 1 : 0.4 }}>
                  <input type="radio" name="method" value={x.method} checked={method === x.method} disabled={!x.provider} onChange={() => setMethod(x.method)} />
                  <L.I size={22} /><b>{L.t}</b><span>{L.d}</span>
                </label>
              );
            })}
          </div>
          {chargedInUsd && (
            <p className="notice small" style={{ marginTop: 14 }}>
              This payment method can't charge Kwacha yet, so you'll be charged <strong>{usd} USD</strong> and your bank converts it. Choose mobile money to pay in Kwacha.
            </p>
          )}
          {anySandbox && (
            <p className="notice" style={{ marginTop: 14 }}>
              <strong>Development mode.</strong> No payment provider keys are configured, so checkout uses a clearly-labelled sandbox gateway. No money moves. Add Stripe, Paystack or Flutterwave keys in <code>.env</code> to go live — the sandbox is disabled in production.
            </p>
          )}
        </fieldset>}

        <button className="btn btn-signal btn-lg btn-block" style={{ marginTop: 32 }} disabled={busy || (!isFree && !chosen?.provider) || !ready}>
          <Lock size={17} /> {isFree ? (busy ? "Preparing your download…" : "Get my free download") : busy ? "Taking you to secure payment…" : `Pay ${chargedInUsd ? usd : m.fmtLocal(total)}`}
        </button>
        <p className="small muted" style={{ textAlign: "center", marginTop: 14 }}>
          Payments are processed securely by {chosen?.provider === "sandbox" ? "the sandbox gateway" : chosen?.provider ? chosen.provider[0].toUpperCase() + chosen.provider.slice(1) : "our payment partner"}. We never see your card or PIN.
        </p>
      </div>

      <aside className="summary" aria-label="Order summary">
        <div className="row" style={{ justifyContent: "space-between" }}><h2 className="display d-s" style={{ margin: 0 }}>Your order</h2><button type="button" className="small link muted" onClick={() => cart.setOpen(true)}>Edit</button></div>
        <div style={{ marginTop: 8 }}>
          {cart.lines.map((l, i) => (
            <div className="line" key={l.key}>
              <div className="art"><img src={l.art} alt="" /></div>
              <div style={{ minWidth: 0 }}><div style={{ fontWeight: 500 }}>{l.title}</div><div className="small muted">{l.artist} · {l.label}</div></div>
              <div className="num">{m.fmtLocal(localLines[i])}</div>
            </div>
          ))}
        </div>
        <div className="total"><span className="muted">Total ({m.cur.code})</span><b className="num">{m.fmtLocal(total)}</b></div>
        <div className="row" style={{ justifyContent: "space-between", marginTop: 10 }}>
          <CurrencySwitch compact />
          {m.cur.code === "ZMW" && <span className="cur-note">K{m.cur.rate.toFixed(2)} = $1 · ≈ {usd}</span>}
        </div>
        {total > 0 && (
          <div className="breakdown" style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <div className="bar" aria-hidden="true"><i style={{ width: `${100 - commissionBps / 100}%` }} /><b style={{ width: `${commissionBps / 100}%` }} /></div>
            <div><span>To the artists ({100 - commissionBps / 100}%)</span><strong className="num" style={{ color: "var(--ink)" }}>{m.fmtLocal(total - platform)}</strong></div>
            <div><span>Platform commission ({commissionBps / 100}%)</span><span className="num">{m.fmtLocal(platform)}</span></div>
          </div>
        )}
      </aside>
    </form>
  );
}
