import type { MetadataRoute } from "next";
import { PAGES, SITE } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const weight: Record<string, number> = { "/": 1, "/3d": 0.9, "/live": 0.9, "/plan": 0.9 };
  return Object.values(PAGES).map((p) => ({
    url: `${SITE}${p.path === "/" ? "" : p.path}`,
    lastModified: new Date(),
    changeFrequency: p.path === "/live" ? "always" : "weekly",
    priority: weight[p.path] ?? 0.5,
  }));
}
