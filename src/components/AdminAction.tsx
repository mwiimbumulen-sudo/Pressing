"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";

/**
 * A button that performs one admin action. `prompt` asks for a note first;
 * `confirm` asks for confirmation.
 */
export default function AdminAction({ action, id, label, value, prompt, confirm: confirmText, tone = "ghost", done }: {
  action: string; id?: string; label: string; value?: unknown; prompt?: string; confirm?: string; tone?: "ghost" | "primary" | "signal" | "link"; done?: string;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const run = async () => {
    let note: string | undefined;
    if (prompt) { const n = window.prompt(prompt); if (n === null) return; note = n; }
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, id, value, note, reference: note }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { toast(j.error || "That didn't work"); return; }
    toast(done ?? "Done"); router.refresh();
  };
  if (tone === "link") return <button className="small link muted" onClick={run} disabled={busy}>{label}</button>;
  return <button className={`btn btn-${tone} btn-xs`} onClick={run} disabled={busy}>{busy ? "…" : label}</button>;
}
