import type { MetadataRoute } from "next";
import { serverApiRequest } from "@/lib/server-api";
import type { CategorySummary } from "@/types/product";

// Rebuilt at most once an hour: a sitemap doesn't need to be live, and it
// shouldn't cost a database round-trip per crawler visit.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "https://www.zylixstore.online";
  const result = await serverApiRequest<{ categories: CategorySummary[] }>("/categories", {
    revalidate: 3600,
    tags: ["categories"],
  });
  const categories = (result?.categories ?? []).filter((c) => !c.parentId);

  return [
    { url: `${base}/`, changeFrequency: "daily", priority: 1 },
    { url: `${base}/shop`, changeFrequency: "daily", priority: 0.9 },
    ...categories.map((c) => ({
      url: `${base}/shop/${c.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
