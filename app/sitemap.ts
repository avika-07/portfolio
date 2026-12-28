import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return [];

  return [
    { url: SITE_URL.toString(), changeFrequency: "monthly", priority: 1 },
    { url: new URL("/projects", SITE_URL).toString(), changeFrequency: "monthly", priority: 0.7 },
  ];
}
