import fs from "node:fs";
import path from "node:path";
import Script from "next/script";
import Link from "next/link";
import { site } from "@/lib/config";
import { getPublishedPosts, fmtDate } from "@/lib/posts";
import { getSiteContent, applyContent, hiddenCss } from "@/lib/content";

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), "content", f), "utf8");

export default async function Landing({ light = false }: { light?: boolean }) {
  const [posts, content] = await Promise.all([getPublishedPosts(3).then((p) => p ?? []), getSiteContent().catch(() => null)]);
  const html = (f: string) => (content ? applyContent(read(f), content) : read(f));
  const css = content ? hiddenCss(content) : "";
  const cfg = JSON.stringify({ whatsapp: site.whatsapp, calendar: site.calendar }).replace(/</g, "\\u003c");
  return (
    <div className={light ? "light-theme" : undefined}>
      <script dangerouslySetInnerHTML={{ __html: `window.__ANGELA_CONFIG=${cfg}` }} />
      {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      <div dangerouslySetInnerHTML={{ __html: html("landing-top.html") }} />
      {posts.length > 0 && (
        <section className="band" id="blog">
          <div className="wrap">
            <div className="head">
              <div>
                <div className="lab">Blog</div>
                <h2>Últimos artículos</h2>
              </div>
              <Link className="out" href="/blog">Ver todos</Link>
            </div>
            <div className="posts">
              {posts.map((p) => (
                <Link key={p.id} href={`/blog/${p.slug}`} className="post-card">
                  <div className="post-cover">
                    {p.cover_url ? <img src={p.cover_url} alt="" loading="lazy" /> : <span>AP</span>}
                  </div>
                  <div className="post-body">
                    {p.category && <span className="tag">{p.category}</span>}
                    <h3>{p.title}</h3>
                    {p.excerpt && <p>{p.excerpt}</p>}
                    <small>{fmtDate(p.published_at)}</small>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      <div dangerouslySetInnerHTML={{ __html: html("landing-bottom.html") }} />
      <Script src="/landing.js" strategy="afterInteractive" />
    </div>
  );
}
