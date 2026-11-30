"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { marked } from "marked";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Post } from "@/lib/posts";

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

const CATS = ["Primeros pasos", "Trading", "Gestión de riesgo", "Psicología", "Finanzas personales", "Análisis semanal"];

export default function PostEditor({ post }: { post: Post | null }) {
  const router = useRouter();
  const sb = useMemo(() => supabaseBrowser(), []);
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [category, setCategory] = useState(post?.category ?? CATS[0]);
  const [cover, setCover] = useState(post?.cover_url ?? "");
  const [content, setContent] = useState(post?.content ?? "");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);

  const finalSlug = slug || slugify(title);

  const upload = async (file: File) => {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from("blog").upload(path, file, { cacheControl: "31536000" });
    if (error) throw error;
    return sb.storage.from("blog").getPublicUrl(path).data.publicUrl;
  };

  const wrap = (before: string, after = before, placeholder = "texto") => {
    const el = ta.current; if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const sel = content.slice(a, b) || placeholder;
    const next = content.slice(0, a) + before + sel + after + content.slice(b);
    setContent(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + before.length, a + before.length + sel.length); });
  };

  const insertImage = async (file?: File) => {
    if (!file) return;
    try {
      setMsg({ t: "ok", m: "Subiendo imagen…" });
      const url = await upload(file);
      setContent((c) => c + `\n\n![${file.name.replace(/\.[^.]+$/, "")}](${url})\n\n`);
      setMsg(null);
    } catch (e) { setMsg({ t: "err", m: "No se pudo subir la imagen: " + (e as Error).message }); }
  };

  const save = async (publish: boolean) => {
    if (!title.trim()) return setMsg({ t: "err", m: "Ponle un título al artículo." });
    if (!finalSlug) return setMsg({ t: "err", m: "La dirección (slug) no puede quedar vacía." });
    setBusy(true); setMsg(null);
    const row = {
      title: title.trim(), slug: finalSlug, excerpt: excerpt.trim() || null, category, cover_url: cover || null, content,
      published: publish,
      published_at: publish ? post?.published_at ?? new Date().toISOString() : post?.published_at ?? null,
    };
    const q = post ? sb.from("posts").update(row).eq("id", post.id).select().single() : sb.from("posts").insert(row).select().single();
    const { data, error } = await q;
    setBusy(false);
    if (error) {
      return setMsg({ t: "err", m: error.code === "23505" ? "Ya existe un artículo con esa dirección. Cambia el slug." : error.message });
    }
    await fetch("/api/revalidate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: finalSlug }) }).catch(() => {});
    setMsg({ t: "ok", m: publish ? "Publicado. Ya está visible en el blog." : "Borrador guardado." });
    if (!post && data) router.replace(`/admin/editor/${data.id}`);
    else router.refresh();
  };

  const remove = async () => {
    if (!post) return;
    setBusy(true);
    const { error } = await sb.from("posts").delete().eq("id", post.id);
    if (error) { setBusy(false); return setMsg({ t: "err", m: error.message }); }
    await fetch("/api/revalidate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: post.slug }) }).catch(() => {});
    router.replace("/admin/blog");
  };

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <main className="editor">
      <div className="ed-main">
        <input className="ed-title" placeholder="Título del artículo" value={title}
          onChange={(e) => { setTitle(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
        <div className="ed-tabs" role="tablist">
          <button role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")}>Escribir</button>
          <button role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")}>Vista previa</button>
          {tab === "write" && (
            <div className="tools">
              <button title="Negrita" onClick={() => wrap("**")}><b>B</b></button>
              <button title="Cursiva" onClick={() => wrap("_")}><i>I</i></button>
              <button title="Subtítulo" onClick={() => wrap("\n## ", "\n", "Subtítulo")}>H2</button>
              <button title="Lista" onClick={() => wrap("\n- ", "", "elemento")}>• Lista</button>
              <button title="Cita" onClick={() => wrap("\n> ", "\n", "cita")}>“ ”</button>
              <button title="Enlace" onClick={() => wrap("[", "](https://)", "texto del enlace")}>Enlace</button>
              <label className="tool-file">Imagen<input type="file" accept="image/*" onChange={(e) => insertImage(e.target.files?.[0])} /></label>
            </div>
          )}
        </div>
        {tab === "write" ? (
          <textarea ref={ta} className="ed-body" value={content} onChange={(e) => setContent(e.target.value)}
            placeholder={"Escribe aquí tu artículo.\n\nUsa ## para subtítulos, **negrita**, - para listas.\nPuedes pegar imágenes con el botón Imagen."} />
        ) : (
          <div className="prose ed-preview" dangerouslySetInnerHTML={{ __html: marked.parse(content || "_Nada que mostrar todavía._", { async: false }) as string }} />
        )}
        <p className="muted small">{words} palabras · {Math.max(1, Math.round(words / 200))} min de lectura</p>
      </div>

      <aside className="ed-side">
        <div className="panel">
          <div className="row2">
            <button className="out" disabled={busy} onClick={() => save(false)}>{post?.published ? "Pasar a borrador" : "Guardar borrador"}</button>
            <button className="btn" disabled={busy} onClick={() => save(true)}>{post?.published ? "Actualizar" : "Publicar"}</button>
          </div>
          {msg && <p className={msg.t === "err" ? "err" : "okmsg"} role="status">{msg.m}</p>}
          {post?.published && <a className="small" href={`/blog/${post.slug}`} target="_blank">Ver artículo publicado ↗</a>}
        </div>

        <div className="panel">
          <label htmlFor="ex">Resumen<textarea id="ex" rows={3} maxLength={220} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} placeholder="Una o dos frases que aparecen en la lista del blog y en Google." /></label>
          <label htmlFor="cat">Categoría
            <select id="cat" value={category} onChange={(e) => setCategory(e.target.value)}>{CATS.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label htmlFor="sl">Dirección
            <input id="sl" value={finalSlug} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} />
            <span className="muted small">/blog/{finalSlug || "…"}</span>
          </label>
        </div>

        <div className="panel">
          <span className="lbl">Imagen de portada</span>
          <div className="cover-pick">{cover ? <img src={cover} alt="" /> : <span className="muted">Sin portada</span>}</div>
          <div className="row2">
            <label className="out sm file">{cover ? "Cambiar" : "Subir imagen"}
              <input type="file" accept="image/*" onChange={async (e) => {
                const f = e.target.files?.[0]; if (!f) return;
                try { setMsg({ t: "ok", m: "Subiendo portada…" }); setCover(await upload(f)); setMsg(null); }
                catch (er) { setMsg({ t: "err", m: "No se pudo subir: " + (er as Error).message }); }
              }} />
            </label>
            {cover && <button className="out sm" onClick={() => setCover("")}>Quitar</button>}
          </div>
        </div>

        {post && (
          <div className="panel">
            {!confirmDel ? (
              <button className="danger" onClick={() => setConfirmDel(true)}>Eliminar artículo</button>
            ) : (
              <>
                <p className="small">¿Eliminar &quot;{post.title}&quot;? No se puede deshacer.</p>
                <div className="row2">
                  <button className="out sm" onClick={() => setConfirmDel(false)}>Cancelar</button>
                  <button className="danger" disabled={busy} onClick={remove}>Sí, eliminar</button>
                </div>
              </>
            )}
          </div>
        )}
      </aside>
    </main>
  );
}
