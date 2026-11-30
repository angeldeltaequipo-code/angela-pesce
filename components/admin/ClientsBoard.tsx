"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Client } from "@/lib/admin";

const STATES = ["nuevo", "en conversación", "cliente", "cerrado"] as const;
const SOURCES = ["WhatsApp", "Instagram", "LinkedIn", "Referido", "Charla", "Web", "Otro"];
const empty = { name: "", company: "", email: "", phone: "", source: "WhatsApp", status: "nuevo", notes: "" };

export default function ClientsBoard({ initial, openNew }: { initial: Client[]; openNew: boolean }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [list, setList] = useState(initial);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string>("todos");
  const [edit, setEdit] = useState<(typeof empty & { id?: string }) | null>(openNew ? { ...empty } : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const shown = list.filter((c) =>
    (filter === "todos" || c.status === filter) &&
    (!q || [c.name, c.company, c.email, c.phone, c.notes].some((v) => v?.toLowerCase().includes(q.toLowerCase())))
  );

  const save = async () => {
    if (!edit?.name.trim()) return setErr("El nombre es obligatorio.");
    setBusy(true); setErr("");
    const row = { name: edit.name.trim(), company: edit.company || null, email: edit.email || null, phone: edit.phone || null, source: edit.source || null, status: edit.status, notes: edit.notes || null };
    const q2 = edit.id ? sb.from("clients").update(row).eq("id", edit.id).select().single() : sb.from("clients").insert(row).select().single();
    const { data, error } = await q2;
    setBusy(false);
    if (error) return setErr(error.message);
    const c = data as Client;
    setList((l) => [c, ...l.filter((x) => x.id !== c.id)]);
    setEdit(null);
  };

  const quickStatus = async (c: Client, status: string) => {
    setList((l) => l.map((x) => (x.id === c.id ? { ...x, status } : x)));
    const { error } = await sb.from("clients").update({ status }).eq("id", c.id);
    if (error) setList((l) => l.map((x) => (x.id === c.id ? c : x)));
  };

  const remove = async (id: string) => {
    setBusy(true);
    const { error } = await sb.from("clients").delete().eq("id", id);
    setBusy(false);
    if (error) return setErr(error.message);
    setList((l) => l.filter((x) => x.id !== id));
    setEdit(null);
  };

  const wa = (p: string | null) => (p ? `https://wa.me/${p.replace(/\D/g, "")}` : null);

  return (
    <>
      <div className="toolbar">
        <input className="search" placeholder="Buscar por nombre, empresa, correo…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar clientes" />
        <div className="seg">
          {["todos", ...STATES].map((s) => (
            <button key={s} className={filter === s ? "on" : ""} onClick={() => setFilter(s)}>
              {s[0].toUpperCase() + s.slice(1)} <small>{s === "todos" ? list.length : list.filter((c) => c.status === s).length}</small>
            </button>
          ))}
        </div>
        <button className="btn" onClick={() => { setErr(""); setEdit({ ...empty }); }}>+ Nuevo cliente</button>
      </div>

      {shown.length === 0 ? (
        <div className="empty-box">
          <h3>{list.length ? "Sin resultados" : "Todavía no hay clientes"}</h3>
          <p className="muted">{list.length ? "Prueba con otra búsqueda o filtro." : "Registra a quienes te escriben para no perder ningún seguimiento."}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="list">
            <thead><tr><th>Cliente</th><th>Contacto</th><th>Estado</th><th>Notas</th><th></th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.name}</b>{c.company && <><br /><span className="muted">{c.company}</span></>}{c.source && <><br /><span className="muted small">vía {c.source}</span></>}</td>
                  <td className="small">
                    {c.phone && <a href={wa(c.phone)!} target="_blank" rel="noopener">WhatsApp {c.phone}</a>}
                    {c.phone && c.email && <br />}
                    {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
                  </td>
                  <td>
                    <select className={`pill-sel s-${c.status.replace(/\s/g, "-")}`} value={c.status} onChange={(e) => quickStatus(c, e.target.value)} aria-label={`Estado de ${c.name}`}>
                      {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="small muted notes-cell">{c.notes}</td>
                  <td className="nowrap"><button className="link" onClick={() => { setErr(""); setEdit({ ...empty, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? ""])) } as typeof empty & { id: string }); }}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edit && (
        <div className="drawer-bg" onClick={(e) => e.target === e.currentTarget && setEdit(null)}>
          <div className="drawer" role="dialog" aria-label={edit.id ? "Editar cliente" : "Nuevo cliente"}>
            <div className="card-h"><h2>{edit.id ? "Editar cliente" : "Nuevo cliente"}</h2><button className="x" onClick={() => setEdit(null)} aria-label="Cerrar">×</button></div>
            <div className="form-g">
              <label htmlFor="c-name">Nombre<input id="c-name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus /></label>
              <label htmlFor="c-co">Empresa<input id="c-co" value={edit.company} onChange={(e) => setEdit({ ...edit, company: e.target.value })} /></label>
              <label htmlFor="c-ph">WhatsApp / teléfono<input id="c-ph" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} placeholder="+56 9 1234 5678" /></label>
              <label htmlFor="c-em">Correo<input id="c-em" type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></label>
              <label htmlFor="c-src">¿Cómo llegó?<select id="c-src" value={edit.source} onChange={(e) => setEdit({ ...edit, source: e.target.value })}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label htmlFor="c-st">Estado<select id="c-st" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label htmlFor="c-no" className="full">Notas<textarea id="c-no" rows={4} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} placeholder="Qué le interesa, próximos pasos, acuerdos…" /></label>
            </div>
            {err && <p className="err">{err}</p>}
            <div className="row2">
              {edit.id && <button className="danger" disabled={busy} onClick={() => remove(edit.id!)}>Eliminar</button>}
              <button className="out" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
