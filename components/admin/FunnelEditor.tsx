"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Funnel } from "@/lib/funnel";
import AudioSlot from "@/components/admin/AudioSlot";

const SCRIPTS: Record<string, string> = {
  welcome: "≈30 seg. «¡Hola! Soy Angela, qué bueno que me escribes. Llevo más de 5 años en negocios digitales y acompaño a personas y empresas a aprender a invertir y emprender con un plan claro. Para ayudarte mejor, elige en el menú qué te interesa y te cuento todo. ¡Hablamos!»",
  asesoria: "≈40 seg. «Te cuento cómo trabajo: partimos con una videollamada de 45 minutos donde vemos tu situación, tus metas y cuánto tiempo puedes dedicarle. Desde ahí armamos un plan a tu medida, con gestión de riesgo desde el primer día. Elige en el botón el horario que te acomode y nos vemos por Meet.»",
  empresa: "≈40 seg. «Hago talleres y charlas de educación financiera para equipos y directivos, presenciales u online, adaptados a cada empresa. En una llamada corta conozco a tu equipo y lo que necesitan, y te propongo un formato. Agenda en el botón y conversamos.»",
  viajes: "≈30 seg. «Con JIFU Viajes accedes a tarifas para miembros en hoteles, resorts, cruceros, vuelos y autos; según JIFU, los miembros ahorran en promedio entre un 20 y un 35% en hoteles. Yo lo uso en mis propios viajes. En una llamada corta te muestro el portal. Elige tu horario en el botón.»",
  equipo: "≈45 seg. «JIFU es una membresía de estilo de vida: viajes, productos de bienestar, educación con educadores y eventos en vivo, y una comunidad internacional. Puedes solo disfrutar los beneficios o compartirla y recibir recompensas según tu participación; los resultados dependen de cada persona. Te lo explico en una llamada sin compromiso. Agenda en el botón.»",
  followup: "≈20 seg. «¡Hola de nuevo! Te escribo porque vi que no alcanzaste a agendar. Si ningún horario te acomoda, respóndeme por aquí y lo coordinamos. ¡Quedo atenta!»",
};

export default function FunnelEditor({ initial }: { initial: Funnel }) {
  const sb = useMemo(() => supabaseBrowser(), []);
  const router = useRouter();
  const [f, setF] = useState<Funnel>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; m: string } | null>(null);
  const setOpt = (i: number, patch: Partial<Funnel["options"][number]>) => setF({ ...f, options: f.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });

  const save = async (enabled = f.enabled) => {
    if (enabled && !/^https:\/\/.+/.test(f.calendar_url)) return setMsg({ t: "err", m: "Antes de activar, pega el link de tu agenda de Google Calendar." });
    setBusy(true); setMsg(null);
    const next = { ...f, enabled };
    const { error } = await sb.from("settings").upsert([{ key: "wa_funnel", value: JSON.stringify(next) }, { key: "calendar_url", value: f.calendar_url || null }]);
    setBusy(false);
    if (error) return setMsg({ t: "err", m: error.message });
    setF(next);
    setMsg({ t: "ok", m: enabled ? "Embudo activo. Las nuevas conversaciones reciben tus audios automáticamente." : "Cambios guardados." });
    router.refresh();
  };

  const audios = [f.welcome.audio, ...f.options.map((o) => o.audio)].filter(Boolean).length;

  return (
    <>
      <section className={`card-p fn-switch ${f.enabled ? "on" : ""}`}>
        <div>
          <h2>{f.enabled ? "El embudo está respondiendo" : "Embudo apagado"}</h2>
          <p className="muted">{f.enabled ? "Cada persona nueva recibe tu bienvenida y su ruta. Cuando alguien escribe algo distinto o tú respondes desde el teléfono, el bot se detiene en ese chat y la conversación queda contigo." : `Graba tus audios (${audios}/5 listos), revisa los textos y actívalo.`}</p>
        </div>
        <button className={f.enabled ? "out" : "btn"} disabled={busy} onClick={() => save(!f.enabled)}>{f.enabled ? "Apagar embudo" : "Activar embudo"}</button>
      </section>

      <div className="flow-g">
        <section className="card-p">
          <h2>1 · Agenda</h2>
          <label className="lbl" htmlFor="cal">Link de tu agenda de Google Calendar</label>
          <input id="cal" className="search" value={f.calendar_url} onChange={(e) => setF({ ...f, calendar_url: e.target.value.trim() })} placeholder="https://calendar.app.google/…" />
          <p className="muted small">Google Calendar → Crear → Agenda de citas (45 min, con Google Meet) → Compartir → copiar link.</p>
          <label className="lbl" htmlFor="ctal">Texto del botón</label>
          <input id="ctal" className="search" maxLength={20} value={f.cta_label} onChange={(e) => setF({ ...f, cta_label: e.target.value })} />
        </section>

        <section className="card-p">
          <h2>2 · Bienvenida</h2>
          <p className="muted small">Se envía a cada persona nueva que no viene de un botón específico de tu web.</p>
          <AudioSlot value={f.welcome.audio} onChange={(a) => setF({ ...f, welcome: { ...f.welcome, audio: a } })} script={SCRIPTS.welcome} />
          <textarea rows={3} value={f.welcome.text} onChange={(e) => setF({ ...f, welcome: { ...f.welcome, text: e.target.value } })} aria-label="Texto de bienvenida" />
          <label className="lbl" htmlFor="mt">Texto del menú</label>
          <input id="mt" className="search" value={f.menu_text} onChange={(e) => setF({ ...f, menu_text: e.target.value })} />
        </section>
      </div>

      <section className="card-p">
        <h2>3 · Rutas según lo que le interesa</h2>
        <p className="muted small">Si la persona viene de un botón de tu web (por ejemplo "Mentoría" o "Viajes"), salta directo a su ruta. Cada ruta envía tu audio, el texto y el botón para agendar.</p>
        <div className="routes">
          {f.options.map((o, i) => (
            <article key={o.id} className="route">
              <div className="form-g">
                <label>Opción del menú<input maxLength={24} value={o.title} onChange={(e) => setOpt(i, { title: e.target.value })} /></label>
                <label>Descripción<input maxLength={72} value={o.desc} onChange={(e) => setOpt(i, { desc: e.target.value })} /></label>
              </div>
              <AudioSlot value={o.audio} onChange={(a) => setOpt(i, { audio: a })} script={SCRIPTS[o.id] ?? SCRIPTS.asesoria} />
              <textarea rows={3} value={o.text} onChange={(e) => setOpt(i, { text: e.target.value })} aria-label={`Texto de ${o.title}`} />
              <details><summary className="small">Palabras que activan esta ruta</summary><input className="search" value={o.keywords} onChange={(e) => setOpt(i, { keywords: e.target.value })} /></details>
            </article>
          ))}
        </div>
      </section>

      <div className="flow-g">
        <section className="card-p">
          <h2>4 · Paso a ti</h2>
          <p className="muted small">Cuando alguien escribe una pregunta propia o pide hablar contigo, el bot responde esto una vez y se detiene en ese chat. Lo verás en WhatsApp como «Te espera».</p>
          <textarea rows={3} value={f.handoff_text} onChange={(e) => setF({ ...f, handoff_text: e.target.value })} aria-label="Mensaje de paso a Angela" />
        </section>
        <section className="card-p">
          <h2>5 · Seguimiento</h2>
          <label className="row-a small"><input type="checkbox" checked={f.followup.enabled} onChange={(e) => setF({ ...f, followup: { ...f.followup, enabled: e.target.checked } })} /> Enviar un recordatorio si no responde</label>
          <label className="lbl" htmlFor="fh">Horas después de su último mensaje</label>
          <input id="fh" className="search" type="number" min={1} max={22} value={f.followup.hours} onChange={(e) => setF({ ...f, followup: { ...f.followup, hours: Math.max(1, Math.min(22, Number(e.target.value) || 4)) } })} />
          <AudioSlot value={f.followup.audio} onChange={(a) => setF({ ...f, followup: { ...f.followup, audio: a } })} script={SCRIPTS.followup} />
          <textarea rows={2} value={f.followup.text} onChange={(e) => setF({ ...f, followup: { ...f.followup, text: e.target.value } })} aria-label="Texto de seguimiento" />
          <p className="muted small">WhatsApp solo permite escribir gratis dentro de las 24 horas desde el último mensaje del cliente; por eso el máximo es 22 horas.</p>
        </section>
      </div>

      <div className="save-bar">
        {msg && <span className={msg.t === "err" ? "err" : "okmsg"}>{msg.m}</span>}
        <button className="btn" disabled={busy} onClick={() => save()}>{busy ? "Guardando…" : "Guardar cambios"}</button>
      </div>
    </>
  );
}
