"use client";
import { useState } from "react";

const REASONS = [["copyright", "Copyright or stolen music"], ["impersonation", "Pretending to be someone else"], ["offensive", "Offensive or harmful content"], ["broken", "Broken files or wrong audio"], ["other", "Something else"]];

/** Lets fans flag a release for the moderation team. */
export default function ReportButton({ releaseId }: { releaseId: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setState("busy");
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const r = await fetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, releaseId }) });
    setState(r.ok ? "done" : "idle");
  };
  if (state === "done") return <p className="small muted">Thanks — our moderation team will take a look.</p>;
  if (!open) return <button className="small muted link" onClick={() => setOpen(true)}>Report this release</button>;
  return (
    <form onSubmit={submit} className="stack panel" style={{ gap: 10, padding: 18 }}>
      <select name="reason" className="select" required defaultValue=""><option value="" disabled>What's wrong?</option>{REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <textarea name="details" className="textarea" style={{ minHeight: 80 }} placeholder="Tell us more (optional)" maxLength={1000} />
      <input name="email" type="email" className="input" placeholder="Your email (optional)" />
      <div className="row"><button className="btn btn-primary btn-sm" disabled={state === "busy"}>Send report</button><button type="button" className="small link muted" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}
