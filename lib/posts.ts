import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { supabasePublic } from "@/lib/supabase/server";

export type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  cover_url: string | null;
  category: string | null;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function getPublishedPosts(limit = 50): Promise<Post[]> {
  const sb = supabasePublic();
  if (!sb) return [];
  const { data, error } = await sb
    .from("posts")
    .select("*")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("posts:", error.message);
    return [];
  }
  return data as Post[];
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  const sb = supabasePublic();
  if (!sb) return null;
  const { data } = await sb.from("posts").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  return (data as Post) ?? null;
}

export function renderMarkdown(md: string) {
  const html = marked.parse(md, { async: false }) as string;
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "h3"]),
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
    transformTags: { a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener" }) },
  });
}

export function fmtDate(d: string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
}

export function readingTime(md: string) {
  return Math.max(1, Math.round(md.split(/\s+/).length / 200));
}
