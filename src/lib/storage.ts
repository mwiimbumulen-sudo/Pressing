import "server-only";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { config } from "./config";

/**
 * Private object storage. Local disk in development (DATA_DIR/files), never
 * under /public. In production replace these five functions with an S3 / R2 /
 * GCS client and serve downloads via short-lived signed URLs instead of
 * streaming through the app server.
 */
const root = () => path.join(config.dataDir, "files");

function resolveKey(key: string) {
  const p = path.resolve(root(), key);
  if (!p.startsWith(root() + path.sep)) throw new Error("Invalid storage key");
  return p;
}

export async function put(key: string, data: Buffer | Uint8Array) {
  const p = resolveKey(key);
  await fs.promises.mkdir(path.dirname(p), { recursive: true });
  await fs.promises.writeFile(p, data);
  return { key, bytes: data.byteLength };
}

export function localPath(key: string) {
  return resolveKey(key);
}

export function exists(key: string) {
  try { return fs.statSync(resolveKey(key)).isFile(); } catch { return false; }
}

export function size(key: string) {
  return fs.statSync(resolveKey(key)).size;
}

export function readStream(key: string, opts?: { start?: number; end?: number }) {
  return fs.createReadStream(resolveKey(key), opts);
}

export function webStream(key: string, opts?: { start?: number; end?: number }) {
  return Readable.toWeb(readStream(key, opts)) as unknown as ReadableStream<Uint8Array>;
}

export const MIME: Record<string, string> = {
  mp3: "audio/mpeg", wav: "audio/wav", flac: "audio/flac", pdf: "application/pdf",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml",
  mp4: "video/mp4", zip: "application/zip", txt: "text/plain",
};

/** Serve a stored file with HTTP Range support (needed for audio seeking on iOS). */
export function rangeResponse(key: string, req: Request, headers: Record<string, string> = {}) {
  const total = size(key);
  const ext = key.split(".").pop()!.toLowerCase();
  const base = { "Content-Type": MIME[ext] || "application/octet-stream", "Accept-Ranges": "bytes", ...headers };
  const range = req.headers.get("range");
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m) {
    let start = m[1] ? parseInt(m[1], 10) : total - parseInt(m[2], 10);
    let end = m[1] && m[2] ? parseInt(m[2], 10) : total - 1;
    if (isNaN(start) || start < 0) start = 0;
    if (end >= total) end = total - 1;
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    return new Response(webStream(key, { start, end }), {
      status: 206,
      headers: { ...base, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${total}` },
    });
  }
  return new Response(webStream(key), { headers: { ...base, "Content-Length": String(total) } });
}
