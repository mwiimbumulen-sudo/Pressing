"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";

export default function CategoryAdd() {
  const [name, setName] = useState("");
  const toast = useToast(); const router = useRouter();
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "genre.add", name }) });
    const j = await r.json();
    if (!r.ok) { toast(j.error); return; }
    setName(""); toast("Category added"); router.refresh();
  };
  return (
    <form onSubmit={add} className="row" style={{ gap: 10, maxWidth: 520, flexWrap: "nowrap" }}>
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. Kalindula, Amapiano, Zamrock" aria-label="New category name" />
      <button className="btn btn-primary" disabled={!name.trim()}>Add</button>
    </form>
  );
}
