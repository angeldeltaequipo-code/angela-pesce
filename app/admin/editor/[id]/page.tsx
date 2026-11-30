import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import AdminBar from "@/components/AdminBar";
import PostEditor from "@/components/PostEditor";
import type { Post } from "@/lib/posts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Editor", robots: { index: false } };

export default async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  if (!sb) return <main className="wrap admin"><p>Falta configurar Supabase (ver README).</p></main>;
  const { data: { user } } = await sb.auth.getUser();
  let post: Post | null = null;
  if (id !== "nuevo") {
    const { data } = await sb.from("posts").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    post = data as Post;
  }
  return (
    <>
      <AdminBar email={user?.email} />
      <PostEditor post={post} />
    </>
  );
}
