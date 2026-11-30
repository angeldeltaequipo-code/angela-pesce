import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { getPostBySlug, renderMarkdown, fmtDate, readingTime } from "@/lib/posts";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPostBySlug((await params).slug);
  if (!post) return { title: "Artículo no encontrado" };
  return {
    title: post.title,
    description: post.excerpt ?? undefined,
    openGraph: { title: post.title, description: post.excerpt ?? undefined, images: post.cover_url ? [post.cover_url] : ["/img/hero.jpg"], type: "article" },
  };
}

export default async function PostPage({ params }: Props) {
  const post = await getPostBySlug((await params).slug);
  if (!post) notFound();
  return (
    <>
      <SiteHeader />
      <main className="article">
        <div className="wrap narrow">
          <Link href="/blog" className="back">← Volver al blog</Link>
          {post.category && <span className="tag">{post.category}</span>}
          <h1>{post.title}</h1>
          <div className="byline">
            <img src="/img/hero.jpg" alt="" />
            <span><b>Angela Pesce</b><br />{fmtDate(post.published_at)} · {readingTime(post.content)} min de lectura</span>
          </div>
        </div>
        {post.cover_url && <div className="wrap"><img className="cover-img" src={post.cover_url} alt="" /></div>}
        <div className="wrap narrow">
          <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content) }} />
          <div className="cta-box">
            <h3>¿Quieres aprender esto con acompañamiento?</h3>
            <p className="muted">Agenda una sesión 1:1 y armamos juntas tu plan.</p>
            <Link className="btn" href="/#asesorias">Agendar llamada</Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
