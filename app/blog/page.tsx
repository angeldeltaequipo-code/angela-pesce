import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { getPublishedPosts, fmtDate, readingTime } from "@/lib/posts";
import { site } from "@/lib/config";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Blog",
  description: "Análisis, estrategia y educación financiera por Angela Pesce, trader con más de 5 años en negocios digitales.",
};

const CATS = ["Primeros pasos", "Trading", "Gestión de riesgo", "Psicología", "Finanzas personales", "Análisis semanal"];
const SOON = [
  { cat: "Gestión de riesgo", title: "Cuánto arriesgar en cada operación", text: "El tamaño de posición es la decisión que más protege tu capital." },
  { cat: "Primeros pasos", title: "Antes de tu primera inversión", text: "Orden financiero, objetivos y una cuenta de práctica." },
  { cat: "Psicología", title: "Disciplina por sobre impulso", text: "Cómo sostener un plan cuando el mercado se mueve en contra." },
];

export default async function Blog({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat } = await searchParams;
  const all = await getPublishedPosts();
  const posts = cat ? all.filter((p) => p.category === cat) : all;
  const [first, ...rest] = posts;
  const wa = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hola Angela 👋 Vi tu blog y me gustaría conversar contigo.")}`;

  return (
    <>
      <SiteHeader />
      <main className="blog-p">
        <section className="blog-hero">
          <div className="wrap">
            <div className="lab">Blog</div>
            <h1>Notas de mercado</h1>
            <p className="lead-b">Análisis, estrategia y educación financiera para decidir con criterio.</p>
            <div className="author">
              <img src="/img/hero.jpg" alt="" />
              <span><b>Angela Pesce</b><small>Trader · +5 años en negocios digitales</small></span>
            </div>
          </div>
        </section>

        <div className="wrap blog-body">
          <nav className="chips" aria-label="Categorías">
            <Link href="/blog" className={!cat ? "on" : ""}>Todo</Link>
            {CATS.map((c) => (
              <Link key={c} href={`/blog?cat=${encodeURIComponent(c)}`} className={cat === c ? "on" : ""}>{c}</Link>
            ))}
          </nav>

          {!first ? (
            <section className="soon">
              <div className="soon-head">
                <h2>{cat ? `Pronto, artículos de ${cat}` : "Los primeros artículos vienen en camino"}</h2>
                <p className="muted">Estos son algunos de los temas que se publicarán aquí.</p>
              </div>
              <div className="posts">
                {SOON.map((s) => (
                  <article key={s.title} className="post-card ghost-card">
                    <div className="post-cover"><span className="soon-mark">Próximamente</span></div>
                    <div className="post-body">
                      <span className="tag">{s.cat}</span>
                      <h3>{s.title}</h3>
                      <p>{s.text}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : (
            <>
              <Link href={`/blog/${first.slug}`} className="feature">
                <div className="post-cover">{first.cover_url ? <img src={first.cover_url} alt="" /> : <span>AP</span>}</div>
                <div>
                  <span className="kicker">Destacado</span>
                  {first.category && <span className="tag">{first.category}</span>}
                  <h2>{first.title}</h2>
                  {first.excerpt && <p className="muted">{first.excerpt}</p>}
                  <small className="muted">{fmtDate(first.published_at)} · {readingTime(first.content)} min de lectura</small>
                </div>
              </Link>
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
            </>
          )}

          <section className="blog-cta">
            <div>
              <h2>¿Prefieres conversarlo directamente?</h2>
              <p className="muted">Cuéntame tu objetivo y vemos el mejor punto de partida para ti.</p>
            </div>
            <a className="btn" href={wa} target="_blank" rel="noopener">Hablar con Angela por WhatsApp</a>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
