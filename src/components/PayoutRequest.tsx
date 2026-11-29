"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";
import { money } from "@/lib/format";

export default function PayoutRequest({ available, min, destination }: { available: number; min: number; destination: string | null }) {
  const [amount, setAmount] = useState((available / 100).toFixed(2));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();
  if (!destination) return <p className="small muted">Add a mobile money or bank account in <a className="link" href="/dashboard/store#payouts">Storefront → Getting paid</a> to withdraw.</p>;
  if (available < min) return <p className="small muted">You can withdraw once your available balance reaches {money(min)}.</p>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const r = await fetch("/api/dashboard/payouts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: Math.round(parseFloat(amount) * 100) }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setErr(j.error); return; }
    toast("Withdrawal requested"); router.refresh();
  };
  return (
    <form onSubmit={submit} className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
        <span className="muted">$</span>
        <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} aria-label="Amount to withdraw" />
        <button className="btn btn-primary" disabled={busy}>{busy ? "Requesting…" : "Withdraw"}</button>
      </div>
      <span className="small muted">To {destination}</span>
      {err && <span className="error">{err}</span>}
    </form>
  );
}
