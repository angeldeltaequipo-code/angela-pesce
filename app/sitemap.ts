import type { MetadataRoute } from "next";
import { getPublishedPosts } from "@/lib/posts";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://www.angelapesce.com";
  const posts = await getPublishedPosts().catch(() => []);
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.8 },
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.published_at ?? undefined, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
