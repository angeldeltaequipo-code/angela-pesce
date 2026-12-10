"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Req = { id: string; created_at: string; title: string; description: string; area: string | null; priority: string; status: string; response: string | null; source: string };
const AREAS = ["Portada", "Sobre mí", "Asesorías", "Viajes", "Equipo", "Blog", "Panel", "Otro"];
const ST: Record<string, string> = { nueva: "s-nuevo", "en revisión": "s-en-conversación", "en progreso": "s-en-conversación", hecha: "s-cliente", descartada: "s-cerrado" };
const fmt = (d: string) => new Date(d).toLocaleDateString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function RequestsBoard({ initial }: { initial: Req[] }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [list, setList] = useState(initial);
  const [f, setF] = useState({ title: "", description: "", area: AREAS[0], priority: "normal" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim() || !f.description.trim()) return setMsg({ t: "err", m: "Escribe un título y el detalle de lo que quieres cambiar." });
    setBusy(true); setMsg(null);
    const { data, error } = await sb.from("change_requests").insert({ title: f.title.trim(), description: f.description.trim(), area: f.area, priority: f.priority }).select().single();
    setBusy(false);
    if (error) return setMsg({ t: "err", m: error.message });
    setList((l) => [data as Req, ...l]);
    setF({ title: "", description: "", area: f.area, priority: "normal" });
    setMsg({ t: "ok", m: "Solicitud enviada. Angel la revisará pronto." });
  };

  const open = list.filter((r) => !["hecha", "descartada"].includes(r.status)).length;

  return (
    <div className="grid-2 wide-left">
      <section className="card-p">
        <div className="card-h"><h2>Tus solicitudes</h2><span className="pill s-en-conversación">{open} abiertas</span></div>
        {list.length === 0 ? <p className="muted empty-s">Aún no has pedido cambios.</p> : (
          <ul className="reqs">
            {list.map((r) => (
              <li key={r.id}>
                <div className="req-h"><b>{r.title}</b><span className={`pill ${ST[r.status]}`}>{r.status}</span></div>
                <p className="muted small">{r.area ? `${r.area} · ` : ""}{fmt(r.created_at)}{r.priority === "alta" ? " · prioridad alta" : ""}{r.source === "claude" ? " · enviada por tu Claude" : ""}</p>
                <p className="req-d">{r.description}</p>
                {r.response && <p className="req-r"><b>Respuesta de Angel:</b> {r.response}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card-p">
        <h2>Pedir un cambio</h2>
        <form className="form-g" onSubmit={send}>
          <label htmlFor="r-t" className="full">¿Qué quieres cambiar?<input id="r-t" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Ej. Cambiar la foto de portada" /></label>
          <label htmlFor="r-a">Sección<select id="r-a" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
          <label htmlFor="r-p">Prioridad<select id="r-p" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option value="baja">Baja</option><option value="normal">Normal</option><option value="alta">Alta</option></select></label>
          <label htmlFor="r-d" className="full">Detalle<textarea id="r-d" rows={6} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Qué hay hoy, cómo debe quedar, textos exactos…" /></label>
          <div className="full"><button className="btn" disabled={busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button></div>
        </form>
        {msg && <p className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</p>}
        <p className="muted small">Tip: para cambiar un texto no necesitas pedirlo: hazlo en <a href="/admin/web">Mi web</a> o dile a tu Claude «cambia el texto de…».</p>
      </section>
    </div>
  );
}
