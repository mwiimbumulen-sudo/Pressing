import type { MetadataRoute } from "next";
import { config } from "@/lib/config";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/library", "/checkout", "/dev/"] }], sitemap: `${config.appUrl}/sitemap.xml` };
}
