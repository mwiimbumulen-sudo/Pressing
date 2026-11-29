import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
let ffmpegOk: boolean | null = null;

/**
 * Audio processing for uploads. Uses ffmpeg when it is installed; otherwise
 * files are stored exactly as uploaded. In production run this in a job queue
 * (e.g. a worker reading from SQS/Redis) instead of inside the request.
 */
export async function hasFfmpeg() {
  if (ffmpegOk === null) ffmpegOk = await run("ffmpeg", ["-version"]).then(() => true, () => false);
  return ffmpegOk;
}

export async function probeDuration(path: string): Promise<number> {
  try {
    const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]);
    return Math.round(parseFloat(stdout)) || 0;
  } catch { return 0; }
}

export async function transcode(input: string, output: string, format: "mp3" | "wav" | "flac") {
  const codec = format === "mp3" ? ["-c:a", "libmp3lame", "-b:a", "320k"] : format === "wav" ? ["-c:a", "pcm_s16le"] : ["-c:a", "flac"];
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", input, "-vn", ...codec, output], { timeout: 600_000 });
}

export async function makePreview(input: string, output: string, start = 30, len = 30) {
  const dur = await probeDuration(input);
  const ss = dur > start + len ? start : Math.max(0, Math.floor((dur - len) / 2));
  await run("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(ss), "-t", String(len), "-i", input, "-vn",
    "-af", `afade=t=in:d=0.8,afade=t=out:st=${len - 3}:d=3`, "-c:a", "libmp3lame", "-b:a", "128k", output], { timeout: 120_000 });
}
