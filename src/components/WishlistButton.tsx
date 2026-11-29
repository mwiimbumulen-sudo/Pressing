"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./AppProvider";
import { Heart } from "./icons";

export default function WishlistButton({ releaseId, saved: initial = false }: { releaseId: string; saved?: boolean }) {
  const [saved, setSaved] = useState(initial);
  const toast = useToast();
  const router = useRouter();
  const click = async () => {
    const r = await fetch("/api/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ releaseId, remove: saved }) });
    if (r.status === 401) { toast("Sign in or open your library to save releases"); return; }
    if (r.ok) { setSaved(!saved); toast(saved ? "Removed from wishlist" : "Saved to your wishlist"); router.refresh(); }
  };
  return (
    <button className="icon-btn" onClick={click} aria-pressed={saved} aria-label={saved ? "Remove from wishlist" : "Save to wishlist"} style={{ color: saved ? "var(--signal)" : undefined, border: "1px solid var(--line-2)" }}>
      <Heart size={18} filled={saved} />
    </button>
  );
}
