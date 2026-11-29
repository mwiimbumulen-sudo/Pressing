import { money } from "@/lib/format";

/** Transparent split of a price between the artist and the platform. */
/** `cents` is in whatever unit `fmt` formats (USD cents by default, or local minor units for fans). */
export default function Breakdown({ cents, bps, artist, compact, fmt = money }: { cents: number; bps: number; artist?: string; compact?: boolean; fmt?: (c: number) => string }) {
  const platform = Math.round((cents * bps) / 10_000);
  const toArtist = cents - platform;
  const pct = 100 - bps / 100;
  return (
    <div className="breakdown" aria-label="Earnings breakdown">
      {!compact && <div className="bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /><b style={{ width: `${bps / 100}%` }} /></div>}
      <div><span>{artist ? `${artist} receives` : "Artist earnings"} ({pct}%)</span><strong className="num" style={{ color: "var(--ink)" }}>{fmt(toArtist)}</strong></div>
      <div><span>Platform commission ({bps / 100}%)</span><span className="num">{fmt(platform)}</span></div>
    </div>
  );
}
