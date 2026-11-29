"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";
import Breakdown from "./Breakdown";

type S = { commissionBps: number; payoutHoldDays: number; minPayoutCents: number; reviewUnverified: boolean; zmwPerUsd: number };

export default function SettingsForm({ initial }: { initial: S }) {
  const [pct, setPct] = useState(String(initial.commissionBps / 100));
  const [hold, setHold] = useState(String(initial.payoutHoldDays));
  const [min, setMin] = useState((initial.minPayoutCents / 100).toFixed(2));
  const [review, setReview] = useState(initial.reviewUnverified);
  const [rate, setRate] = useState(String(initial.zmwPerUsd));
  const [example, setExample] = useState("100");
  const [busy, setBusy] = useState(false);
  const toast = useToast(); const router = useRouter();
  const bps = Math.round(parseFloat(pct || "0") * 100);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "settings.save", value: { commissionBps: bps, payoutHoldDays: parseInt(hold || "0"), minPayoutCents: Math.round(parseFloat(min || "0") * 100), reviewUnverified: review, zmwPerUsd: parseFloat(rate || "0") } }) });
    const j = await r.json(); setBusy(false);
    toast(r.ok ? "Settings saved" : j.error); if (r.ok) router.refresh();
  };
  return (
    <form onSubmit={save} className="dash-grid" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 0 }}>
      <div className="panel stack">
        <h2>Commission</h2>
        <div className="field"><label htmlFor="pct">Platform commission (%)</label>
          <input id="pct" className="input" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.replace(/[^0-9.]/g, ""))} />
          <span className="hint">Applies to new sales only. Each sale stores the rate it was made at, so past earnings never change.</span></div>
        <div className="field"><label htmlFor="hold">Payout holding period (days)</label><input id="hold" className="input" inputMode="numeric" value={hold} onChange={(e) => setHold(e.target.value.replace(/\D/g, ""))} /><span className="hint">Earnings stay “pending” this long to cover refunds and chargebacks.</span></div>
        <div className="field"><label htmlFor="min">Minimum withdrawal (USD)</label><input id="min" className="input" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value.replace(/[^0-9.]/g, ""))} /></div>
        <label className="check"><input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} /> Review releases from unverified artists before they go live</label>
        <div className="field"><label htmlFor="zmw">Kwacha per US dollar (ZMW prices for Zambian fans)</label><input id="zmw" className="input" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value.replace(/[^0-9.]/g, ""))} />
          <span className="hint">Zambian fans see and pay prices converted at this rate, rounded to whole Kwacha (a $9 release shows as K{Math.round(9 * parseFloat(rate || "0"))}). Update it as the market rate moves — it is not fetched automatically.</span></div>
        <button className="btn btn-primary" style={{ justifySelf: "start" }} disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      </div>
      <div className="panel stack">
        <h2>What artists see</h2>
        <div className="field"><label htmlFor="ex">Example sale price</label><input id="ex" className="input" inputMode="decimal" value={example} onChange={(e) => setExample(e.target.value.replace(/[^0-9.]/g, ""))} /></div>
        <Breakdown cents={Math.round(parseFloat(example || "0") * 100)} bps={bps} />
        <p className="small muted" style={{ margin: 0 }}>For example, an album selling for 100 (in any currency) earns the artist {100 - bps / 100} and the platform {bps / 100}.</p>
      </div>
    </form>
  );
}
