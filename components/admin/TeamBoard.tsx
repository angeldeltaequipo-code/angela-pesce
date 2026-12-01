"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export type Member = { id: string; name: string; phone: string | null; email: string | null; city: string | null; status: string; joined_at: string | null; next_followup: string | null; notes: string | null; updated_at: string; kind: string | null; pillar: string | null };
const KINDS: Record<string, string> = { miembro: "Miembro", socio: "Socio" };
const PILLARS = ["viajes", "salud", "educación", "comunidad"] as const;
const STATES = ["prospecto", "en formación", "activo", "inactivo"] as const;
const empty = { name: "", phone: "", email: "", city: "", status: "prospecto", joined_at: "", next_followup: "", notes: "", kind: "miembro", pillar: "" };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
const fmt = (d: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "—");
const cls: Record<string, string> = { prospecto: "s-nuevo", "en formación": "s-en-conversación", activo: "s-cliente", inactivo: "s-cerrado" };

export default function TeamBoard({ initial }: { initial: Member[] }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [list, setList] = useState(initial);
  const [filter, setFilter] = useState("todos");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<(typeof empty & { id?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const t = today();
  const due = list.filter((m) => m.next_followup && m.next_followup <= t && m.status !== "inactivo");
  const shown = list.filter((m) => (filter === "todos" || m.status === filter) && (!q || [m.name, m.city, m.phone, m.email, m.notes, m.pillar, m.kind].some((v) => v?.toLowerCase().includes(q.toLowerCase()))));

  const save = async () => {
    if (!edit?.name.trim()) return setErr("El nombre es obligatorio.");
    setBusy(true); setErr("");
    const row = {
      name: edit.name.trim(), phone: edit.phone || null, email: edit.email || null, city: edit.city || null, status: edit.status,
      joined_at: edit.joined_at || (edit.status === "activo" || edit.status === "en formación" ? t : null), next_followup: edit.next_followup || null, notes: edit.notes || null,
      kind: edit.kind || "miembro", pillar: edit.pillar || null,
    };
    const qy = edit.id ? sb.from("team_members").update(row).eq("id", edit.id).select().single() : sb.from("team_members").insert(row).select().single();
    const { data, error } = await qy;
    setBusy(false);
    if (error) return setErr(error.message);
    const m = data as Member;
    setList((l) => [m, ...l.filter((x) => x.id !== m.id)]);
    setEdit(null);
  };

  const quick = async (m: Member, patch: Partial<Member>) => {
    setList((l) => l.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
    const { error } = await sb.from("team_members").update(patch).eq("id", m.id);
    if (error) setList((l) => l.map((x) => (x.id === m.id ? m : x)));
  };

  const wa = (p: string | null) => (p ? `https://wa.me/${p.replace(/\D/g, "")}` : null);

  return (
    <>
      <div className="kpis">
        {STATES.map((s) => <div className="kpi" key={s}><span>{s[0].toUpperCase() + s.slice(1)}</span><b>{list.filter((m) => m.status === s).length}</b><small>{s === "activo" ? "trabajando contigo" : s === "prospecto" ? "interesados" : s === "en formación" ? "aprendiendo" : "en pausa"}</small></div>)}
      </div>

      {due.length > 0 && (
        <section className="card-p">
          <div className="card-h"><h2>Seguimientos para hoy</h2><span className="pill s-en-conversación">{due.length}</span></div>
          <ul className="checklist">
            {due.map((m) => (
              <li key={m.id} className="due">
                <div><b>{m.name}</b><small className="muted">{m.status}{m.next_followup && m.next_followup < t ? ` · atrasado desde ${fmt(m.next_followup)}` : ""}</small></div>
                <div className="row-a">
                  {m.phone && <a className="out sm" href={wa(m.phone)!} target="_blank" rel="noopener">WhatsApp</a>}
                  <button className="chk ok" onClick={() => { const d = new Date(); d.setDate(d.getDate() + 7); quick(m, { next_followup: d.toISOString().slice(0, 10) }); }}>Hecho · en 7 días</button>
                  <button className="chk" onClick={() => quick(m, { next_followup: null })}>Quitar</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="toolbar">
        <input className="search" placeholder="Buscar por nombre, ciudad, teléfono…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar en tu comunidad" />
        <div className="seg">{["todos", ...STATES].map((s) => <button key={s} className={filter === s ? "on" : ""} onClick={() => setFilter(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}</div>
        <button className="btn" onClick={() => { setErr(""); setEdit({ ...empty }); }}>+ Agregar persona</button>
      </div>

      {shown.length === 0 ? (
        <div className="empty-box"><h3>{list.length ? "Sin resultados" : "Tu comunidad JIFU empieza aquí"}</h3><p className="muted">{list.length ? "Prueba con otra búsqueda o filtro." : "Agrega a las personas interesadas y a quienes ya se sumaron para acompañar su avance."}</p></div>
      ) : (
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Persona</th><th>Contacto</th><th>Estado</th><th>Próximo seguimiento</th><th></th></tr></thead>
            <tbody>
              {shown.map((m) => (
                <tr key={m.id}>
                  <td><b>{m.name}</b>{m.city && <><br /><span className="muted small">{m.city}</span></>}{m.joined_at && <><br /><span className="muted small">desde {fmt(m.joined_at)}</span></>}<br /><span className="small muted">{KINDS[m.kind ?? "miembro"]}{m.pillar ? ` · ${m.pillar}` : ""}</span></td>
                  <td className="small">{m.phone && <a href={wa(m.phone)!} target="_blank" rel="noopener">WhatsApp {m.phone}</a>}{m.phone && m.email && <br />}{m.email}</td>
                  <td><select className={`pill-sel ${cls[m.status]}`} value={m.status} onChange={(e) => quick(m, { status: e.target.value })} aria-label={`Estado de ${m.name}`}>{STATES.map((s) => <option key={s} value={s}>{s}</option>)}</select></td>
                  <td className="nowrap small">{m.next_followup ? <span className={m.next_followup <= t ? "warnline" : ""}>{fmt(m.next_followup)}</span> : "—"}</td>
                  <td><button className="link" onClick={() => { setErr(""); setEdit({ ...empty, ...Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v ?? ""])) } as typeof empty & { id: string }); }}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {err && !edit && <p className="err">{err}</p>}

      {edit && (
        <div className="drawer-bg" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
          <div className="drawer" role="dialog" aria-label={edit.id ? "Editar integrante" : "Nueva persona"}>
            <div className="card-h"><h2>{edit.id ? "Editar" : "Nueva persona"}</h2><button className="x" onClick={() => setEdit(null)} aria-label="Cerrar">×</button></div>
            <div className="form-g">
              <label htmlFor="m-n">Nombre<input id="m-n" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></label>
              <label htmlFor="m-c">Ciudad<input id="m-c" value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} /></label>
              <label htmlFor="m-p">WhatsApp<input id="m-p" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="+56 9 1234 5678" /></label>
              <label htmlFor="m-e">Correo<input id="m-e" type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></label>
              <label htmlFor="m-s">Estado<select id="m-s" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label htmlFor="m-k">Tipo<select id="m-k" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}><option value="miembro">Miembro · disfruta los beneficios</option><option value="socio">Socio · comparte JIFU</option></select></label>
              <label htmlFor="m-pi">Le interesa<select id="m-pi" value={edit.pillar} onChange={(e) => setEdit({ ...edit, pillar: e.target.value })}><option value="">—</option>{PILLARS.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select></label>
              <label htmlFor="m-f">Próximo seguimiento<input id="m-f" type="date" value={edit.next_followup} onChange={(e) => setEdit({ ...edit, next_followup: e.target.value })} /></label>
              <label htmlFor="m-no" className="full">Notas<textarea id="m-no" rows={4} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} placeholder="Objetivos, avance, próximos pasos…" /></label>
            </div>
            {err && <p className="err">{err}</p>}
            <div className="row2"><button className="out" onClick={() => setEdit(null)}>Cancelar</button><button className="btn" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar"}</button></div>
          </div>
        </div>
      )}
    </>
  );
}
