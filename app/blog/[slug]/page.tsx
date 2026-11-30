import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { site } from "@/lib/config";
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
            <p className="muted">Escríbeme y agendamos una sesión para armar tu plan.</p>
            <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(`Hola Angela 👋 Leí tu artículo "${post.title}" y me gustaría agendar una asesoría.`)}`}>Hablar por WhatsApp</a>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
