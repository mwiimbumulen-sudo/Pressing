"use client";
import Link from "next/link";
import { useState } from "react";

export default function AuthForm({ mode, role: initialRole = "fan", next }: { mode: "login" | "signup"; role?: "fan" | "artist"; next?: string }) {
  const [role, setRole] = useState(initialRole);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const r = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, role }) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error); setBusy(false); return; }
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    window.location.href = safeNext ?? (j.role === "admin" ? "/admin" : j.role === "artist" ? (mode === "signup" ? "/onboarding" : "/dashboard") : "/library");
  };
  return (
    <div className="wrap" style={{ maxWidth: 480, paddingTop: 150, paddingBottom: 120, minHeight: "80vh" }}>
      <span className="eyebrow"><span className="dot" />{mode === "login" ? "Welcome back" : role === "artist" ? "For artists" : "For fans"}</span>
      <h1 className="display d-l" style={{ margin: "14px 0 10px" }}>{mode === "login" ? "Sign in." : role === "artist" ? "Open your store." : "Keep your music together."}</h1>
      <p className="muted" style={{ marginTop: 0 }}>
        {mode === "login" ? "Artists manage their store; fans see their library on every device." : role === "artist" ? "Free to start. You keep 90% of every sale, withdrawn to bank or mobile money." : "Optional — you can always buy without an account."}
      </p>
      {mode === "signup" && (
        <div className="seg" style={{ margin: "24px 0 8px" }}>
          {(["fan", "artist"] as const).map((r) => (
            <label key={r}><input type="radio" name="r" checked={role === r} onChange={() => setRole(r)} /><b>{r === "fan" ? "I'm a fan" : "I'm an artist"}</b><span>{r === "fan" ? "Library, wishlist, follows" : "Sell music, see sales"}</span></label>
          ))}
        </div>
      )}
      <form onSubmit={submit} className="stack" style={{ marginTop: 24 }}>
        {mode === "signup" && <div className="field"><label htmlFor="name">{role === "artist" ? "Artist or band name" : "Your name"}</label><input id="name" name="name" className="input" required autoComplete={role === "artist" ? "organization" : "name"} /></div>}
        <div className="field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" required autoComplete="email" /></div>
        <div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" required minLength={mode === "signup" ? 8 : 1} autoComplete={mode === "signup" ? "new-password" : "current-password"} /></div>
        {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Sign in" : role === "artist" ? "Create my store" : "Create account"}</button>
      </form>
      <p className="small muted" style={{ marginTop: 24 }}>
        {mode === "login" ? <>New here? <Link className="link" href="/signup">Create an account</Link> · <Link className="link" href="/signup?role=artist">Sell your music</Link></> : <>Already have an account? <Link className="link" href="/login">Sign in</Link></>}
      </p>
      {mode === "login" && <p className="notice small" style={{ marginTop: 24 }}>Demo accounts (password <code>pressing-demo</code>): <code>thegenesis@pressing.demo</code> (artist) · <code>fan@pressing.demo</code> (customer) · <code>admin@pressing.demo</code> (administrator)</p>}
    </div>
  );
}
