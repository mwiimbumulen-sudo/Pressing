import type { MetadataRoute } from "next";
import { config } from "@/lib/config";
import { all } from "@/lib/db";
import { VISIBLE } from "@/lib/queries";

export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  const u = config.appUrl;
  const rel = all<any>(`SELECT r.slug, r.release_date FROM releases r JOIN artists a ON a.id = r.artist_id WHERE ${VISIBLE}`);
  const art = all<any>("SELECT slug FROM artists WHERE status = 'active' AND onboarded = 1");
  return [
    { url: `${u}/`, changeFrequency: "daily", priority: 1 }, { url: `${u}/discover`, changeFrequency: "daily" }, { url: `${u}/artists` }, { url: `${u}/sell` },
    ...art.map((a) => ({ url: `${u}/artist/${a.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...rel.map((r) => ({ url: `${u}/release/${r.slug}`, lastModified: r.release_date, priority: 0.9 })),
  ];
}
