import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import AdminBar from "@/components/AdminBar";
import { fmtDate, type Post } from "@/lib/posts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panel", robots: { index: false } };

export default async function Admin() {
  const sb = await supabaseServer();
  if (!sb) return <main className="wrap admin"><p>Falta configurar Supabase (ver README).</p></main>;
  const { data: { user } } = await sb.auth.getUser();
  const { data } = await sb.from("posts").select("*").order("updated_at", { ascending: false });
  const posts = (data ?? []) as Post[];
  const pub = posts.filter((p) => p.published).length;

  return (
    <>
      <AdminBar email={user?.email} />
      <main className="wrap admin">
        <div className="head">
          <div>
            <h1>Hola, Angela</h1>
            <p className="muted">{posts.length} artículos · {pub} publicados · {posts.length - pub} borradores</p>
          </div>
          <Link className="btn" href="/admin/editor/nuevo">+ Nuevo artículo</Link>
        </div>
        {posts.length === 0 ? (
          <div className="empty-box">
            <h3>Todavía no hay artículos</h3>
            <p className="muted">Escribe el primero: puede ser una guía para empezar a invertir o tu análisis de la semana.</p>
            <Link className="btn" href="/admin/editor/nuevo">Escribir mi primer artículo</Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="list">
              <thead><tr><th>Título</th><th>Estado</th><th>Actualizado</th><th></th></tr></thead>
              <tbody>
                {posts.map((p) => (
                  <tr key={p.id}>
                    <td><b>{p.title || "Sin título"}</b><br /><span className="muted">/blog/{p.slug}</span></td>
                    <td><span className={p.published ? "st on" : "st"}>{p.published ? "Publicado" : "Borrador"}</span></td>
                    <td className="nowrap">{fmtDate(p.updated_at)}</td>
                    <td className="nowrap"><Link href={`/admin/editor/${p.id}`}>Editar</Link>{p.published && <> · <Link href={`/blog/${p.slug}`} target="_blank">Ver</Link></>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
