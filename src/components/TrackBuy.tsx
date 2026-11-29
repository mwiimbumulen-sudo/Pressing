"use client";
import { useCart, useMoney, type CartLine } from "./AppProvider";

export default function TrackBuy({ line }: { line: Omit<CartLine, "key"> }) {
  const cart = useCart();
  const m = useMoney();
  const inBag = cart.lines.some((l) => l.trackId === line.trackId);
  return (
    <button className="btn btn-ghost btn-xs" onClick={() => cart.add(line, { open: false })} disabled={inBag} aria-label={`Buy ${line.title} for ${m.fmt(line.priceCents)}`}>
      {inBag ? "In bag" : m.fmt(line.priceCents)}
    </button>
  );
}
