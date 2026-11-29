import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { config } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dev outbox", robots: { index: false } };

// Development-only viewer for emails written to DATA_DIR/outbox.
export default function Outbox() {
  if (!config.devOutbox) notFound();
  const dir = path.join(config.dataDir, "outbox");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).sort().reverse().slice(0, 20) : [];
  const mails = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
  return (
    <div className="wrap page-top" style={{ paddingBottom: 120 }}>
      <span className="eyebrow">Development only</span>
      <h1 className="display d-l" style={{ margin: "12px 0 32px" }}>Email outbox</h1>
      {mails.length === 0 && <p className="muted">No emails yet. Complete a checkout or request a library link.</p>}
      <div className="stack" style={{ gap: 40 }}>
        {mails.map((m, i) => (
          <div key={i}>
            <div className="small"><strong>{m.subject}</strong> → {m.to} <span className="muted">· {m.at}</span></div>
            <iframe srcDoc={m.html} title={m.subject} style={{ width: "100%", height: 560, border: "1px solid var(--line)", borderRadius: 12, marginTop: 10, background: "#0d0c0b" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
