"use client";
import { useRef, useState } from "react";
import { money } from "@/lib/format";

type Unit = "usd" | "cents" | "count";
const fmt = (u: Unit) => (v: number) => (u === "usd" ? money(Math.round(v * 100)) : u === "cents" ? money(v) : v.toLocaleString());

/**
 * Single-series area/line chart with crosshair + tooltip.
 * One series → no legend; the panel title names it.
 */
export function LineChart({ data, height = 220, unit, label }: {
  data: { x: string; y: number; sub?: string }[]; height?: number; unit: Unit; label: string;
}) {
  const format = fmt(unit);
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 800, H = height, padL = 8, padR = 8, padT = 12, padB = 26;
  const max = Math.max(1, ...data.map((d) => d.y)) * 1.12;
  const x = (i: number) => padL + (i / Math.max(1, data.length - 1)) * (W - padL - padR);
  const y = (v: number) => padT + (1 - v / max) * (H - padT - padB);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.y).toFixed(1)}`).join(" ");
  const area = `${line} L${x(data.length - 1)} ${H - padB} L${x(0)} ${H - padB} Z`;
  const ticks = [0.5, 1].map((t) => max * t / 1.12);
  const labelIdx = [0, Math.floor((data.length - 1) / 2), data.length - 1];

  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const rel = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(((rel - padL) / (W - padL - padR)) * (data.length - 1)))));
  };
  const h = hover != null ? data[hover] : null;
  return (
    <div className="chart" ref={ref} onPointerMove={move} onPointerLeave={() => setHover(null)} role="img" aria-label={`${label}: ${data.length} points, latest ${format(data[data.length - 1]?.y ?? 0)}`}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none">
        <defs><linearGradient id="lc-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".28" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
        <g className="grid">{ticks.map((t) => <line key={t} x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />)}
          <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} vectorEffect="non-scaling-stroke" /></g>
        <path d={area} fill="url(#lc-fill)" />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {h && <line x1={x(hover!)} x2={x(hover!)} y1={padT} y2={H - padB} stroke="var(--ink-2)" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="axis" style={{ position: "relative", height: 0 }}>
        {labelIdx.map((i, k) => (
          <span key={i} className="meta" style={{ position: "absolute", top: -20, left: k === 0 ? 0 : k === 1 ? "50%" : undefined, right: k === 2 ? 0 : undefined, transform: k === 1 ? "translateX(-50%)" : undefined, textTransform: "none" }}>{data[i]?.x}</span>
        ))}
        <span className="meta" style={{ position: "absolute", top: -(H - y(ticks[1])) - 18, left: 4, textTransform: "none" }}>{format(ticks[1])}</span>
      </div>
      {h && (
        <>
          <div style={{ position: "absolute", left: `${(x(hover!) / W) * 100}%`, top: y(h.y), width: 10, height: 10, borderRadius: "50%", background: "var(--accent)", border: "2px solid var(--bg-2)", transform: "translate(-50%,-50%)", pointerEvents: "none" }} />
          <div className="tip" style={{ left: `${Math.min(88, Math.max(12, (x(hover!) / W) * 100))}%`, top: y(h.y) }}><b className="num">{format(h.y)}</b>{h.x}{h.sub ? ` · ${h.sub}` : ""}</div>
        </>
      )}
    </div>
  );
}

/** Horizontal bars, text in ink, value labels on every row (small n). */
export function BarList({ rows, unit }: { rows: { label: string; value: number; sub?: string }[]; unit: Unit }) {
  const format = fmt(unit);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="bar-row" key={r.label} title={`${r.label}: ${format(r.value)}`}>
          <div className="top"><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}{r.sub && <span className="muted"> · {r.sub}</span>}</span><span className="num">{format(r.value)}</span></div>
          <div className="bar-track"><i style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}
