"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { checkContent, type Block, type Faq, type SiteContent } from "@/lib/content-check";

export type Version = { id: string; created_at: string; source: string; note: string | null; content: string };
const when = (d: string) => new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function WebEditor({ blocks, defaultFaq, initial, sections, hideable, versions }: {
  blocks: Block[]; defaultFaq: Faq[]; initial: SiteContent; sections: Record<string, string>; hideable: string[]; versions: Version[];
}) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const router = useRouter();
  const [texts, setTexts] = useState<Record<string, string>>(initial.texts);
  const [faq, setFaq] = useState<Faq[]>(initial.faq ?? defaultFaq);
  const [hidden, setHidden] = useState<string[]>(initial.hidden);
  const [open, setOpen] = useState<string>("hero");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  const bySection = useMemo(() => {
    const m = new Map<string, Block[]>();
    for (const b of blocks) m.set(b.section, [...(m.get(b.section) ?? []), b]);
    return m;
  }, [blocks]);

  const setText = (b: Block, v: string) => { setDirty(true); setTexts((t) => { const n = { ...t }; if (v.trim() === b.text || !v.trim()) delete n[b.key]; else n[b.key] = v; return n; }); };
  const faqChanged = JSON.stringify(faq) !== JSON.stringify(defaultFaq);

  const save = async (content?: SiteContent, note?: string) => {
    const c: SiteContent = content ?? { texts: Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, v.trim()])), faq: faqChanged ? faq.filter((f) => f.q.trim() && f.a.trim()) : null, hidden };
    const problem = checkContent(c);
    if (problem) return setMsg({ t: "err", m: problem });
    setBusy(true); setMsg(null);
    const value = JSON.stringify(c);
    const { error } = await sb.from("settings").upsert({ key: "site_content", value });
    if (!error) await sb.from("site_content_history").insert({ content: value, source: "panel", note: note ?? "Cambios desde el panel" });
    await fetch("/api/revalidate", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
    setBusy(false);
    if (error) return setMsg({ t: "err", m: error.message });
    setDirty(false);
    setMsg({ t: "ok", m: "Publicado. Tu web se actualiza en menos de un minuto." });
    router.refresh();
  };

  const restore = (v: Version) => {
    try {
      const c = JSON.parse(v.content) as SiteContent;
      setTexts(c.texts ?? {}); setFaq(c.faq ?? defaultFaq); setHidden(c.hidden ?? []);
      save(c, `Restaurada la versión del ${when(v.created_at)}`);
    } catch { setMsg({ t: "err", m: "Esa versión no se pudo leer." }); }
  };

  const edited = Object.keys(texts).length;

  return (
    <>
      <section className="card-p web-tip">
        <p><b>Cómo funciona:</b> abre una sección, cambia el texto y presiona <b>Publicar cambios</b>. Si borras un texto, vuelve al original. Para destacar palabras en cursiva y con otra tipografía, enciérralas entre asteriscos: <i>Aprende {"*sin hacerlo sola*"}</i>. Puedes deshacer desde el historial. Para fotos, diseño o secciones nuevas usa <a href="/admin/solicitudes">Cambios y mejoras</a>.</p>
        <p className="muted small">Por seguridad la web no permite prometer ganancias, ingresos ni resultados sin riesgo, y el aviso de riesgo del pie de página no se puede quitar.</p>
      </section>

      <div className="web-g">
        <div className="web-secs">
          {[...bySection.entries()].map(([sec, list]) => {
            if (sec === "preguntas") return null;
            const isHidden = hidden.includes(sec);
            const n = list.filter((b) => texts[b.key] !== undefined).length;
            return (
              <section key={sec} className={`card-p web-sec ${open === sec ? "on" : ""} ${isHidden ? "off" : ""}`}>
                <div className="card-h">
                  <button className="web-sec-h" onClick={() => setOpen(open === sec ? "" : sec)} aria-expanded={open === sec}>
                    <h2>{sections[sec] ?? sec}</h2>
                    <span className="muted small">{isHidden ? "Oculta · " : ""}{list.length} textos{n ? ` · ${n} editados` : ""}</span>
                  </button>
                  {hideable.includes(sec) && (
                    <label className="row-a small"><input type="checkbox" checked={!isHidden} onChange={(e) => { setDirty(true); setHidden((h) => (e.target.checked ? h.filter((x) => x !== sec) : [...h, sec])); }} /> Mostrar</label>
                  )}
                </div>
                {open === sec && (
                  <div className="web-fields">
                    {list.map((b) => {
                      const v = texts[b.key] ?? b.text;
                      const long = b.text.length > 70 || ["p"].includes(b.tag);
                      const changed = texts[b.key] !== undefined;
                      return (
                        <label key={b.key} className={`web-f ${changed ? "ch" : ""}`}>
                          <span className="small muted">{b.tag === "h1" || b.tag === "h2" ? "Título" : b.tag === "h3" ? "Subtítulo" : b.tag === "button" || b.tag === "a" ? "Botón / enlace" : b.tag === "li" || b.tag === "span" ? "Punto" : "Texto"}{changed && <> · <button type="button" className="link" onClick={() => setText(b, "")}>volver al original</button></>}</span>
                          {long ? <textarea rows={Math.min(6, Math.ceil(v.length / 70) + 1)} value={v} onChange={(e) => setText(b, e.target.value)} /> : <input value={v} onChange={(e) => setText(b, e.target.value)} />}
                        </label>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          <section className={`card-p web-sec ${open === "faq" ? "on" : ""}`}>
            <div className="card-h">
              <button className="web-sec-h" onClick={() => setOpen(open === "faq" ? "" : "faq")} aria-expanded={open === "faq"}>
                <h2>Preguntas frecuentes</h2><span className="muted small">{faq.length} preguntas</span>
              </button>
            </div>
            {open === "faq" && (
              <div className="web-fields">
                {faq.map((f, i) => (
                  <div key={i} className="faq-ed">
                    <input value={f.q} placeholder="Pregunta" onChange={(e) => { setDirty(true); setFaq(faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x))); }} aria-label={`Pregunta ${i + 1}`} />
                    <textarea rows={2} value={f.a} placeholder="Respuesta" onChange={(e) => { setDirty(true); setFaq(faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x))); }} aria-label={`Respuesta ${i + 1}`} />
                    <div className="row-a">
                      <button type="button" className="out sm" disabled={i === 0} onClick={() => { setDirty(true); const n = [...faq]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setFaq(n); }}>↑</button>
                      <button type="button" className="out sm" disabled={i === faq.length - 1} onClick={() => { setDirty(true); const n = [...faq]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setFaq(n); }}>↓</button>
                      <button type="button" className="link" onClick={() => { setDirty(true); setFaq(faq.filter((_, j) => j !== i)); }}>Quitar</button>
                    </div>
                  </div>
                ))}
                <div className="row-a">
                  <button type="button" className="out sm" onClick={() => { setDirty(true); setFaq([...faq, { q: "", a: "" }]); }}>+ Agregar pregunta</button>
                  {faqChanged && <button type="button" className="link" onClick={() => { setDirty(true); setFaq(defaultFaq); }}>Volver a las originales</button>}
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="card-p web-hist">
          <h2>Historial</h2>
          <p className="muted small">{edited} textos editados{hidden.length ? ` · ${hidden.length} secciones ocultas` : ""}{faqChanged ? " · preguntas editadas" : ""}</p>
          {versions.length === 0 ? <p className="muted small">Aún no hay cambios. Tu web está con sus textos originales.</p> : (
            <ul className="rank">
              {versions.map((v, i) => (
                <li key={v.id}><span>{v.note || "Cambio"}<small className="muted"> · {when(v.created_at)} · {v.source === "claude" ? "tu Claude" : "panel"}</small></span>{i > 0 && <button className="link" disabled={busy} onClick={() => restore(v)}>Restaurar</button>}</li>
              ))}
            </ul>
          )}
          {versions.length > 0 && <button className="link small" disabled={busy} onClick={() => { setTexts({}); setFaq(defaultFaq); setHidden([]); save({ texts: {}, faq: null, hidden: [] }, "Volví a los textos originales"); }}>Volver todo al original</button>}
        </aside>
      </div>

      <div className="save-bar">
        {msg && <span className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</span>}
        {dirty && !msg && <span className="muted small">Tienes cambios sin publicar</span>}
        <button className="btn" disabled={busy || !dirty} onClick={() => save()}>{busy ? "Publicando…" : "Publicar cambios"}</button>
      </div>
    </>
  );
}
