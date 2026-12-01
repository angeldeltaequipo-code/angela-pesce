"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";
import { site } from "@/lib/config";

export type Contact = { wa_id: string; name: string | null; client_id: string | null; last_message_at: string | null; last_inbound_at: string | null; last_preview: string | null; unread: number; bot_state: string | null; bot_paused: boolean; path: string | null };
type Msg = { id: string; wa_message_id: string | null; direction: string; via: string; body: string | null; status: string | null; created_at: string; media_url: string | null };
const STATE: Record<string, string> = { menu: "Bot: en el menú", ruta: "Bot: le envió la agenda", humano: "Te espera a ti" };

const tz = "America/Santiago";
const hhmm = (d: string) => new Date(d).toLocaleTimeString("es-CL", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
const when = (d: string | null) => {
  if (!d) return "";
  const x = new Date(d), today = new Date().toLocaleDateString("en-CA", { timeZone: tz });
  return x.toLocaleDateString("en-CA", { timeZone: tz }) === today ? hhmm(d) : x.toLocaleDateString("es-CL", { timeZone: tz, day: "numeric", month: "short" });
};
const fmtPhone = (w: string) => "+" + w.replace(/^(\d{2})(\d)(\d{4})(\d{4})$/, "$1 $2 $3 $4");
const ticks: Record<string, string> = { sent: "✓", delivered: "✓✓", read: "✓✓", failed: "!" };

export default function WhatsAppInbox({ initial, calendarUrl }: { initial: Contact[]; calendarUrl?: string | null }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const [contacts, setContacts] = useState(initial);
  const [sel, setSel] = useState<string | null>(initial[0]?.wa_id ?? null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [onlyWaiting, setOnlyWaiting] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);

  const loadContacts = useCallback(async () => {
    const { data } = await sb.from("wa_contacts").select("*").order("last_message_at", { ascending: false, nullsFirst: false }).limit(300);
    if (data) setContacts(data as Contact[]);
  }, [sb]);

  const loadMsgs = useCallback(async (id: string) => {
    const { data } = await sb.from("wa_messages").select("*").eq("wa_id", id).order("created_at", { ascending: true }).limit(500);
    if (data) setMsgs(data as Msg[]);
  }, [sb]);

  useEffect(() => {
    if (!sel) return;
    loadMsgs(sel);
    sb.from("wa_contacts").update({ unread: 0 }).eq("wa_id", sel).then(() => setContacts((c) => c.map((x) => (x.wa_id === sel ? { ...x, unread: 0 } : x))));
  }, [sel, loadMsgs, sb]);

  useEffect(() => {
    const t = setInterval(() => { loadContacts(); if (sel) loadMsgs(sel); }, 8000);
    return () => clearInterval(t);
  }, [loadContacts, loadMsgs, sel]);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length, sel]);

  const cur = contacts.find((c) => c.wa_id === sel);
  const windowOpen = cur?.last_inbound_at ? Date.now() - +new Date(cur.last_inbound_at) < 24 * 3600 * 1000 : false;
  const shown = contacts.filter((c) => (!onlyWaiting || (c.bot_state === "humano" && c.unread > 0)) && (!q || (c.name ?? "").toLowerCase().includes(q.toLowerCase()) || c.wa_id.includes(q.replace(/\D/g, "") || "~")));

  const toggleBot = async (c: Contact) => {
    const takeOver = !(c.bot_paused || c.bot_state === "humano");
    const patch = takeOver ? { bot_paused: true } : { bot_paused: false, bot_state: c.path ? "ruta" : null };
    setContacts((l) => l.map((x) => (x.wa_id === c.wa_id ? { ...x, ...patch } : x)));
    await sb.from("wa_contacts").update(patch).eq("wa_id", c.wa_id);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sel || !text.trim()) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/whatsapp/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ to: sel, text }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error || "No se pudo enviar.");
    setText("");
    loadMsgs(sel); loadContacts();
  };

  if (contacts.length === 0) {
    return (
      <div className="empty-box">
        <h3>WhatsApp conectado ✓</h3>
        <p className="muted">Cuando alguien te escriba, la conversación aparecerá aquí en segundos. Los mensajes que envíes desde tu teléfono también se sincronizan.</p>
      </div>
    );
  }

  return (
    <div className="wa">
      <aside className="wa-list">
        <input className="search" placeholder="Buscar chat…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar chat" />
        <div className="seg"><button className={!onlyWaiting ? "on" : ""} onClick={() => setOnlyWaiting(false)}>Todos</button><button className={onlyWaiting ? "on" : ""} onClick={() => setOnlyWaiting(true)}>Te esperan <small>{contacts.filter((c) => c.bot_state === "humano" && c.unread > 0).length}</small></button></div>
        <ul>
          {shown.map((c) => (
            <li key={c.wa_id}>
              <button className={c.wa_id === sel ? "on" : ""} onClick={() => setSel(c.wa_id)}>
                <span className="av">{(c.name || "#").slice(0, 1).toUpperCase()}</span>
                <span className="wa-meta"><b>{c.name || fmtPhone(c.wa_id)}</b><small>{c.bot_state === "humano" && c.unread > 0 ? "⏳ Te espera · " : c.bot_paused ? "" : c.bot_state ? "🤖 " : ""}{c.last_preview}</small></span>
                <span className="wa-side"><small>{when(c.last_message_at)}</small>{c.unread > 0 && <i>{c.unread}</i>}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className="wa-thread">
        {cur ? (
          <>
            <header className="wa-h">
              <div><b>{cur.name || fmtPhone(cur.wa_id)}</b><small className="muted">{fmtPhone(cur.wa_id)}</small></div>
              <div className="row-a">
                <span className={`pill ${cur.bot_state === "humano" || cur.bot_paused ? "s-en-conversación" : "s-nuevo"}`}>{cur.bot_paused ? "Bot pausado" : STATE[cur.bot_state ?? ""] ?? "Bot listo"}</span>
                <button className="out sm" onClick={() => toggleBot(cur)}>{cur.bot_paused || cur.bot_state === "humano" ? "Devolver al bot" : "Lo atiendo yo"}</button>
                {cur.client_id && <Link className="out sm" href="/admin/clientes">Ver en Clientes</Link>}
                <a className="out sm" href={`https://wa.me/${cur.wa_id}`} target="_blank" rel="noopener">Abrir en WhatsApp</a>
              </div>
            </header>
            <div className="wa-msgs">
              {msgs.map((m) => (
                <div key={m.id} className={`bub ${m.direction === "out" ? "out" : "in"}`}>
                  {m.media_url && /audio/.test(m.body ?? "") ? <audio controls preload="none" src={m.media_url} /> : <p>{m.body}</p>}
                  <small>{hhmm(m.created_at)}{m.direction === "out" && <> · {m.via === "app" ? "desde el teléfono" : m.via === "bot" ? "🤖 automático" : "desde el panel"} {m.status ? ticks[m.status] ?? "" : ""}</>}</small>
                </div>
              ))}
              <div ref={end} />
            </div>
            <form className="wa-compose" onSubmit={send}>
              {!windowOpen && <p className="warnline small">Pasaron más de 24 h desde su último mensaje: responde desde tu teléfono (WhatsApp solo permite plantillas aprobadas por la API).</p>}
              <div className="quick">
                {calendarUrl && <button type="button" className="chip-q" onClick={() => setText((t) => `${t ? t + "\n\n" : ""}Agenda aquí tu llamada conmigo por Meet: ${calendarUrl}`)}>📅 Link de agenda</button>}
                <button type="button" className="chip-q" onClick={() => setText((t) => `${t ? t + "\n\n" : ""}Aquí puedes ver la plataforma y registrarte con mi enlace: ${site.jifu}`)}>✈️ Mi tienda JIFU</button>
              </div>
              <div className="row-a">
                <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un mensaje…" aria-label="Mensaje"
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }} />
                <button className="btn" disabled={busy || !text.trim() || !windowOpen}>{busy ? "…" : "Enviar"}</button>
              </div>
              {err && <p className="err small">{err}</p>}
            </form>
          </>
        ) : <p className="muted empty-s">Elige un chat.</p>}
      </section>
    </div>
  );
}
