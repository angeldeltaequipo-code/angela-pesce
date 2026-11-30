import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { getPublishedPosts, fmtDate, readingTime } from "@/lib/posts";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Blog",
  description: "Artículos de trading, inversión y finanzas personales para mujeres, por Angela Pesce.",
};

export default async function Blog() {
  const posts = await getPublishedPosts();
  const [first, ...rest] = posts;
  return (
    <>
      <SiteHeader />
      <main className="wrap blog">
        <div className="blog-head">
          <div className="lab">Blog</div>
          <h1>Aprende a invertir, un artículo a la vez</h1>
          <p className="muted">Trading, gestión de riesgo y finanzas personales explicados de forma simple.</p>
        </div>
        {!first && <p className="empty">Pronto publicaremos los primeros artículos.</p>}
        {first && (
          <Link href={`/blog/${first.slug}`} className="feature">
            <div className="post-cover">{first.cover_url ? <img src={first.cover_url} alt="" /> : <span>AP</span>}</div>
            <div>
              {first.category && <span className="tag">{first.category}</span>}
              <h2>{first.title}</h2>
              {first.excerpt && <p className="muted">{first.excerpt}</p>}
              <small className="muted">{fmtDate(first.published_at)} · {readingTime(first.content)} min de lectura</small>
            </div>
          </Link>
        )}
        {rest.length > 0 && (
          <div className="posts">
            {rest.map((p) => (
              <Link key={p.id} href={`/blog/${p.slug}`} className="post-card">
                <div className="post-cover">{p.cover_url ? <img src={p.cover_url} alt="" loading="lazy" /> : <span>AP</span>}</div>
                <div className="post-body">
                  {p.category && <span className="tag">{p.category}</span>}
                  <h3>{p.title}</h3>
                  {p.excerpt && <p>{p.excerpt}</p>}
                  <small>{fmtDate(p.published_at)} · {readingTime(p.content)} min</small>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
