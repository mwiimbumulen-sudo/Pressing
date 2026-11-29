"use client";
import { useEffect, useState } from "react";

export default function PendingPoll({ orderId }: { orderId: string }) {
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries > 60) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/orders/${orderId}`).then((r) => r.json()).catch(() => null);
      if (r && r.status !== "pending") window.location.href = `/api/checkout/return?order=${orderId}`;
      else setTries((n) => n + 1);
    }, 2000);
    return () => clearTimeout(t);
  }, [tries, orderId]);
  return (
    <div style={{ marginTop: 40 }}>
      <div className="eq" style={{ height: 28, gap: 4 }}><i style={{ width: 5 }} /><i style={{ width: 5 }} /><i style={{ width: 5 }} /></div>
      {tries > 60 && <p className="muted small" style={{ marginTop: 20 }}>Still waiting on the provider. We'll email you the moment it clears — you can safely close this page.</p>}
    </div>
  );
}
