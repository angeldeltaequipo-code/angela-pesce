import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import PostEditor from "@/components/PostEditor";
import type { Post } from "@/lib/posts";


export default async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  if (!sb) return <main className="wrap admin"><p>Falta configurar Supabase (ver README).</p></main>;
  let post: Post | null = null;
  if (id !== "nuevo") {
    const { data } = await sb.from("posts").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    post = data as Post;
  }
  return (
    <>
      <PostEditor post={post} />
    </>
  );
}
