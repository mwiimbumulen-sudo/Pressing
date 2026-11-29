"use client";
import Link from "next/link";
import { useState } from "react";

export default function LibraryAccess({ expired, signedIn }: { expired: boolean; signedIn: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [dev, setDev] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setState("busy"); setErr(null);
    const r = await fetch("/api/library/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const j = await r.json();
    if (!r.ok) { setErr(j.error); setState("idle"); return; }
    setDev(!!j.devOutbox); setState("sent");
  };
  return (
    <div className="wrap page-top" style={{ maxWidth: 620, minHeight: "75vh", paddingTop: 160 }}>
      <span className="eyebrow"><span className="dot" />Your library</span>
      <h1 className="display d-l" style={{ margin: "16px 0" }}>Find your music.</h1>
      {expired && <div className="notice warn" style={{ marginBottom: 20 }}>That link has expired. Request a fresh one below.</div>}
      {state === "sent" ? (
        <div className="notice good">
          If <strong>{email}</strong> has purchases, a link to your library is on its way. It works for 72 hours on any device.
          {dev && <> In development, emails land in the <Link className="link" href="/dev/outbox">dev outbox</Link>.</>}
        </div>
      ) : (
        <>
          <p className="lede">No account needed. Enter the email you used at checkout and we'll send you a secure link to every record you've bought.</p>
          <form onSubmit={submit} className="stack" style={{ marginTop: 28 }}>
            <input className="input" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" autoComplete="email" />
            {err && <span className="error">{err}</span>}
            <button className="btn btn-primary btn-lg" disabled={state === "busy"}>Email me my library link</button>
          </form>
        </>
      )}
      {!signedIn && <p className="small muted" style={{ marginTop: 32 }}>Have an account? <Link className="link" href="/login?next=/library">Sign in</Link></p>}
    </div>
  );
}
