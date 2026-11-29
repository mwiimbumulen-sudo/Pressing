"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { display, fmtLocal, fromLocal, toLocal, type Cur, type CurrencyCode } from "@/lib/currency";

/* ─────────────────────────── Player ─────────────────────────── */
export type PlayerTrack = {
  id: string; title: string; artist: string; artistSlug: string; releaseId: string; releaseSlug: string;
  releaseTitle: string; art: string; full?: boolean; // full = owned stream, otherwise 30s preview
};

type PlayerState = {
  queue: PlayerTrack[]; index: number; playing: boolean; time: number; duration: number; volume: number; muted: boolean;
  current: PlayerTrack | null;
  playQueue: (q: PlayerTrack[], start?: number) => void;
  toggle: () => void; next: () => void; prev: () => void; seek: (t: number) => void;
  setVolume: (v: number) => void; toggleMute: () => void;
  isCurrent: (trackId: string) => boolean; isReleasePlaying: (releaseId: string) => boolean;
};

/* ─────────────────────────── Cart ─────────────────────────── */
export type CartLine = {
  key: string; releaseId: string; editionId?: string; trackId?: string; amountCents?: number;
  title: string; artist: string; art: string; label: string; priceCents: number; releaseSlug: string;
};
type CartState = {
  lines: CartLine[]; open: boolean; setOpen: (o: boolean) => void;
  add: (l: Omit<CartLine, "key">, opts?: { open?: boolean }) => void; remove: (key: string) => void; clear: () => void;
  totalCents: number;
};

const PlayerCtx = createContext<PlayerState | null>(null);
const CartCtx = createContext<CartState | null>(null);
const ToastCtx = createContext<(msg: string) => void>(() => {});

/* ─────────────────────────── Currency ─────────────────────────── */
type CurrencyState = {
  cur: Cur;
  setCode: (c: CurrencyCode) => void;
  fmt: (usdCents: number) => string;          // USD cents → "K225" / "$9"
  local: (usdCents: number) => number;        // USD cents → local minor units
  fmtLocal: (localMinor: number) => string;
  toUsd: (localMinor: number) => number;
};
const CurrencyCtx = createContext<CurrencyState | null>(null);
export const useMoney = () => useContext(CurrencyCtx)!;

/** A price in the viewer's currency. Use this anywhere a fan sees money. */
export function Price({ cents, free }: { cents: number; free?: string }) {
  const m = useMoney();
  return <>{cents === 0 && free ? free : m.fmt(cents)}</>;
}

export const usePlayer = () => useContext(PlayerCtx)!;
export const useCart = () => useContext(CartCtx)!;
export const useToast = () => useContext(ToastCtx);

function track(type: string, releaseId?: string) {
  try {
    navigator.sendBeacon?.("/api/events", new Blob([JSON.stringify({ type, releaseId })], { type: "application/json" }));
  } catch {}
}
export { track as trackEvent };

export default function AppProvider({ children, currency }: { children: React.ReactNode; currency: Cur }) {
  const [cur, setCur] = useState<Cur>(currency);
  const currencyState = useMemo<CurrencyState>(() => ({
    cur,
    setCode: (code) => {
      setCur((c) => ({ ...c, code }));
      document.cookie = `pr_cur=${code}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    },
    fmt: (c) => display(c, cur),
    local: (c) => toLocal(c, cur),
    fmtLocal: (m) => fmtLocal(m, cur.code),
    toUsd: (m) => fromLocal(m, cur),
  }), [cur]);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<PlayerTrack[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVol] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const loggedPreview = useRef(new Set<string>());
  const current = queue[index] ?? null;

  useEffect(() => {
    const a = new Audio();
    a.preload = "metadata";
    audio.current = a;
    const on = (e: string, f: () => void) => a.addEventListener(e, f);
    on("timeupdate", () => setTime(a.currentTime));
    on("durationchange", () => setDuration(a.duration || 0));
    on("play", () => setPlaying(true));
    on("pause", () => setPlaying(false));
    try { const v = Number(localStorage.getItem("pr_vol")); if (v >= 0 && v <= 1 && localStorage.getItem("pr_vol") !== null) { a.volume = v; setVol(v); } } catch {}
    return () => { a.pause(); a.src = ""; };
  }, []);

  const load = useCallback((t: PlayerTrack) => {
    const a = audio.current!;
    a.src = t.full ? `/api/stream/${t.id}` : `/api/preview/${t.id}`;
    setTime(0); setDuration(0);
    a.play().catch(() => setPlaying(false));
    if (!t.full && !loggedPreview.current.has(t.releaseId)) { loggedPreview.current.add(t.releaseId); track("preview", t.releaseId); }
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.releaseTitle, artwork: [{ src: t.art, sizes: "1000x1000", type: "image/svg+xml" }] });
    }
  }, []);

  const playQueue = useCallback((q: PlayerTrack[], start = 0) => {
    if (!q.length) return;
    setQueue(q); setIndex(start); load(q[start]);
  }, [load]);

  const go = useCallback((i: number) => {
    if (i < 0 || i >= queue.length) { audio.current?.pause(); return; }
    setIndex(i); load(queue[i]);
  }, [queue, load]);

  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => {
    const a = audio.current!;
    if (a.currentTime > 3 || index === 0) a.currentTime = 0; else go(index - 1);
  }, [go, index]);
  const toggle = useCallback(() => {
    const a = audio.current!;
    if (!current) return;
    if (a.paused) a.play().catch(() => {}); else a.pause();
  }, [current]);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const end = () => next();
    a.addEventListener("ended", end);
    return () => a.removeEventListener("ended", end);
  }, [next]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.setActionHandler("play", toggle);
    navigator.mediaSession.setActionHandler("pause", toggle);
    navigator.mediaSession.setActionHandler("nexttrack", next);
    navigator.mediaSession.setActionHandler("previoustrack", prev);
  }, [toggle, next, prev]);

  // Space bar toggles playback (outside form fields)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.code !== "Space" || /INPUT|TEXTAREA|SELECT|BUTTON/.test(el.tagName) || el.isContentEditable || !current) return;
      e.preventDefault(); toggle();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [toggle, current]);

  useEffect(() => { document.body.classList.toggle("has-player", !!current); }, [current]);

  const player = useMemo<PlayerState>(() => ({
    queue, index, playing, time, duration, volume, muted, current, playQueue, toggle, next, prev,
    seek: (t) => { if (audio.current) audio.current.currentTime = t; },
    setVolume: (v) => { if (audio.current) { audio.current.volume = v; audio.current.muted = false; } setVol(v); setMuted(false); try { localStorage.setItem("pr_vol", String(v)); } catch {} },
    toggleMute: () => { if (audio.current) { audio.current.muted = !audio.current.muted; setMuted(audio.current.muted); } },
    isCurrent: (id) => current?.id === id,
    isReleasePlaying: (rid) => playing && current?.releaseId === rid,
  }), [queue, index, playing, time, duration, volume, muted, current, playQueue, toggle, next, prev]);

  /* Cart, persisted per browser */
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const hydrated = useRef(false);
  useEffect(() => {
    try { const s = localStorage.getItem("pr_bag"); if (s) setLines(JSON.parse(s)); } catch {}
    hydrated.current = true;
  }, []);
  useEffect(() => { if (hydrated.current) try { localStorage.setItem("pr_bag", JSON.stringify(lines)); } catch {} }, [lines]);

  const [toastMsg, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((m: string) => {
    setToast(m); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const cart = useMemo<CartState>(() => ({
    lines, open, setOpen,
    add: (l, opts) => {
      const key = `${l.releaseId}:${l.editionId ?? ""}:${l.trackId ?? ""}`;
      setLines((ls) => {
        // One edition per release: choosing another edition replaces the previous one.
        const rest = ls.filter((x) => x.key !== key && !(l.editionId && x.editionId && x.releaseId === l.releaseId));
        return [...rest, { ...l, key }];
      });
      track("add_to_cart", l.releaseId);
      if (opts?.open !== false) setOpen(true); else toast("Added to your bag");
    },
    remove: (key) => setLines((ls) => ls.filter((l) => l.key !== key)),
    clear: () => setLines([]),
    totalCents: lines.reduce((s, l) => s + (l.amountCents ?? l.priceCents), 0),
  }), [lines, open, toast]);

  return (
    <CurrencyCtx.Provider value={currencyState}>
    <ToastCtx.Provider value={toast}>
      <CartCtx.Provider value={cart}>
        <PlayerCtx.Provider value={player}>
          {children}
          <div className={`toast ${toastMsg ? "show" : ""}`} role="status" aria-live="polite">{toastMsg}</div>
        </PlayerCtx.Provider>
      </CartCtx.Provider>
    </ToastCtx.Provider>
    </CurrencyCtx.Provider>
  );
}
