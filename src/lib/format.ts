export const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);

export const moneyExact = (cents: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export const duration = (sec: number) => {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
};

export const totalDuration = (sec: number) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
};

export const date = (iso: string, opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" }) => {
  const s = iso.length === 10 ? iso + "T12:00:00Z" : iso.includes("T") ? iso : iso.replace(" ", "T") + "Z";
  return new Date(s).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
};

export const bytes = (n: number) =>
  n > 1e9 ? (n / 1e9).toFixed(1) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB";

export const RELEASE_TYPE: Record<string, string> = {
  album: "Album", ep: "EP", single: "Single", instrumental: "Instrumental", bundle: "Bundle",
};

export const GENRES = ["Gospel", "Hip-Hop", "R&B", "Afrobeat", "Soul", "Instrumental", "Acoustic", "Electronic"] as const;
export const genreSlug = (g: string) => g.toLowerCase().replace(/&/g, "n").replace(/[^a-z]+/g, "-");
export const genreFromSlug = (s: string) => GENRES.find((g) => genreSlug(g) === s);
