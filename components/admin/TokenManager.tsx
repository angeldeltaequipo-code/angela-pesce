"use client";
import { useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Tok = { id: string; name: string; created_at: string; last_used_at: string | null };

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" }) : "nunca");

function Copy({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="out sm" type="button" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* clipboard blocked */ }
    }}>{ok ? "¡Copiado!" : label}</button>
  );
}

export default function TokenManager({ initial }: { initial: Tok[] }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [list, setList] = useState(initial);
  const [fresh, setFresh] = useState<string | null>(null);
  const [name, setName] = useState("Mi Claude");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);

  const create = async () => {
    setBusy(true); setErr("");
    const raw = crypto.getRandomValues(new Uint8Array(24));
    const token = "ap_" + hex(raw.buffer);
    const hash = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
    const { data, error } = await sb.from("api_tokens").insert({ name: name.trim() || "Claude", token_hash: hash }).select("id,name,created_at,last_used_at").single();
    setBusy(false);
    if (error) return setErr(error.message);
    setList((l) => [data as Tok, ...l]);
    setFresh(token);
  };

  const revoke = async (id: string) => {
    const { error } = await sb.from("api_tokens").delete().eq("id", id);
    if (error) return setErr(error.message);
    setList((l) => l.filter((t) => t.id !== id));
    setConfirm(null);
  };

  const url = fresh ? `${typeof window !== "undefined" ? window.location.origin : ""}/api/mcp/${fresh}` : "";

  return (
    <>
      <section className="card-p claude-connect">
        {!fresh ? (
          <>
            <h2>{list.length ? "Crear otra conexión" : "Conecta tu Claude en 2 pasos"}</h2>
            <p className="muted">Se crea un enlace privado para tu Claude. Úsalo solo tú: quien lo tenga puede ver y editar tu panel.</p>
            <div className="row-a">
              <input className="search" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre de la conexión" placeholder="Ej. Claude en mi computador" />
              <button className="btn" disabled={busy} onClick={create}>{busy ? "Creando…" : "Conectar mi Claude"}</button>
            </div>
          </>
        ) : (
          <>
            <h2>Tu enlace está listo</h2>
            <p className="warnline">Cópialo ahora: por seguridad no se vuelve a mostrar.</p>
            <div className="codebox"><code>{url}</code><Copy text={url} /></div>

            <div className="howto-grid">
              <div>
                <b>En Claude (web, escritorio o celular)</b>
                <ol>
                  <li>Abre <b>Configuración → Conectores</b>.</li>
                  <li>Toca <b>Agregar conector personalizado</b>.</li>
                  <li>Nombre: <i>Panel Angela Pesce</i>. URL: pega el enlace de arriba.</li>
                  <li>Guarda y actívalo en el chat desde el menú de herramientas.</li>
                </ol>
              </div>
              <div>
                <b>En Claude Code (terminal)</b>
                <p className="muted small">Pega este comando:</p>
                <div className="codebox"><code>{`claude mcp add --transport http angela-pesce ${url}`}</code><Copy text={`claude mcp add --transport http angela-pesce ${url}`} /></div>
              </div>
            </div>
            <button className="out" onClick={() => setFresh(null)}>Listo, ya lo copié</button>
          </>
        )}
        {err && <p className="err">{err}</p>}
      </section>

      {list.length > 0 && (
        <section className="card-p">
          <h2>Conexiones activas</h2>
          <ul className="toklist">
            {list.map((t) => (
              <li key={t.id}>
                <div><b>{t.name}</b><small className="muted">Creada {fmt(t.created_at)} · último uso: {fmt(t.last_used_at)}</small></div>
                {confirm === t.id ? (
                  <div className="row-a"><span className="small">¿Desconectar? Ese Claude perderá acceso.</span><button className="out sm" onClick={() => setConfirm(null)}>Cancelar</button><button className="danger" onClick={() => revoke(t.id)}>Desconectar</button></div>
                ) : (
                  <button className="out sm" onClick={() => setConfirm(t.id)}>Desconectar</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
