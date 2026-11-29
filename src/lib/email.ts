import "server-only";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

/**
 * Transactional email. Uses Resend (https://resend.com) when RESEND_API_KEY is
 * set; otherwise writes the message to DATA_DIR/outbox so it can be read at
 * /dev/outbox during development. Swap `send` for SES/Postmark as needed.
 */
export async function sendEmail(to: string, subject: string, html: string) {
  if (config.email.resendKey) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.email.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.email.from, to, subject, html }),
    });
    if (!r.ok) console.error("[email] Resend error", r.status, await r.text());
    return;
  }
  const dir = path.join(config.dataDir, "outbox");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${Date.now()}-${to.replace(/[^a-z0-9]/gi, "_")}.json`);
  fs.writeFileSync(file, JSON.stringify({ to, subject, html, at: new Date().toISOString() }));
  console.log(`[email] (dev outbox) → ${to}: ${subject}`);
}

const shell = (body: string) => `<!doctype html><html><body style="margin:0;background:#0d0c0b;color:#f3efe8;font-family:Georgia,serif">
<div style="max-width:560px;margin:0 auto;padding:48px 28px">
<div style="font:600 13px/1 Helvetica,Arial,sans-serif;letter-spacing:.32em">PRESSING</div>
${body}
<p style="margin-top:48px;font:12px/1.6 Helvetica,Arial,sans-serif;color:#8a847b">You're receiving this because you bought music on Pressing. Every purchase goes directly to the artist.</p>
</div></body></html>`;

export function receiptEmail(o: {
  number: string; total: string; items: { title: string; artist: string; edition: string; price: string }[]; libraryUrl: string;
}) {
  const rows = o.items.map((i) => `<tr><td style="padding:14px 0;border-bottom:1px solid #2a2724">
    <div style="font-size:18px">${esc(i.title)}</div>
    <div style="font:13px Helvetica,Arial,sans-serif;color:#a29b90">${esc(i.artist)} · ${esc(i.edition)}</div></td>
    <td style="padding:14px 0;border-bottom:1px solid #2a2724;text-align:right;font:14px Helvetica,Arial,sans-serif">${i.price}</td></tr>`).join("");
  return shell(`<h1 style="font-weight:400;font-size:34px;line-height:1.15;margin:40px 0 8px">The music is yours.</h1>
<p style="font:15px/1.6 Helvetica,Arial,sans-serif;color:#c9c2b7">Order ${o.number}. Your downloads are ready, and your library link below works on any device.</p>
<table style="width:100%;border-collapse:collapse;margin:28px 0">${rows}
<tr><td style="padding:16px 0;font:600 14px Helvetica,Arial,sans-serif">Total</td><td style="text-align:right;font:600 14px Helvetica,Arial,sans-serif">${o.total}</td></tr></table>
<a href="${o.libraryUrl}" style="display:inline-block;background:#f3efe8;color:#0d0c0b;padding:16px 28px;border-radius:999px;text-decoration:none;font:600 14px Helvetica,Arial,sans-serif">Open my library</a>
<p style="font:12px/1.6 Helvetica,Arial,sans-serif;color:#8a847b;margin-top:20px">Keep this email: the link is your key to re-download your music. Download links inside the library expire after ${config.downloadTtlMin} minutes and refresh each time you visit.</p>`);
}

export function magicLinkEmail(url: string) {
  return shell(`<h1 style="font-weight:400;font-size:30px;margin:40px 0 12px">Your library is waiting.</h1>
<p style="font:15px/1.6 Helvetica,Arial,sans-serif;color:#c9c2b7">Use the button below to open your purchased music. The link works for 72 hours.</p>
<a href="${url}" style="display:inline-block;background:#f3efe8;color:#0d0c0b;padding:16px 28px;border-radius:999px;text-decoration:none;font:600 14px Helvetica,Arial,sans-serif">Open my library</a>`);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
