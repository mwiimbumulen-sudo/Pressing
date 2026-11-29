"use client";
import { useState } from "react";
import { Check } from "./icons";

export default function FollowForm({ artistId, artistName, following, known }: { artistId: string; artistName: string; following: boolean; known: boolean }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">(following ? "done" : "idle");
  const [email, setEmail] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    const r = await fetch("/api/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ artistId, email: known ? undefined : email }) });
    setState(r.ok ? "done" : "error");
  };
  if (state === "done")
    return <div className="row" style={{ gap: 10, fontWeight: 500 }}><Check /> You're following {artistName}. We'll email you when there's new music.</div>;
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
      {!known && <input type="email" required placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email for updates" />}
      <button className="btn btn-primary btn-lg" disabled={state === "busy"}>{known ? `Follow ${artistName}` : "Get release updates"}</button>
      {state === "error" && <span className="small">Something went wrong — please try again.</span>}
    </form>
  );
}
