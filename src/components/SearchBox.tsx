"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search } from "./icons";

export default function SearchBox({ initial, autoFocus }: { initial: string; autoFocus?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  // Debounced live search
  useEffect(() => {
    if (q === initial) return;
    const t = setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      if (q.trim()) p.set("q", q.trim()); else p.delete("q");
      p.delete("focus");
      router.replace(`${path}?${p.toString()}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="row" style={{ gap: 14, borderBottom: "1px solid var(--line-2)", paddingBottom: 14, maxWidth: 720 }}>
      <Search size={22} />
      <span className="sr-only">Search music</span>
      <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="Search artists, albums, songs, genres"
        style={{ flex: 1, background: "none", border: 0, outline: 0, fontSize: 22, fontFamily: "var(--serif)" }} />
    </label>
  );
}
