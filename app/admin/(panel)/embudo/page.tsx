import { getAdmin, getSetting } from "@/lib/admin";
import { mergeFunnel } from "@/lib/funnel";
import FunnelEditor from "@/components/admin/FunnelEditor";
import Link from "next/link";

export default async function Embudo() {
  const { sb } = await getAdmin();
  const [raw, key, cal] = await Promise.all([getSetting(sb, "wa_funnel"), getSetting(sb, "wa_api_key"), getSetting(sb, "calendar_url")]);
  const funnel = mergeFunnel(raw);
  if (!funnel.calendar_url && cal) funnel.calendar_url = cal;
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: contacts }, { data: clients }, { data: meets }] = await Promise.all([
    sb.from("wa_contacts").select("bot_state,path,handoff_at,followup_sent_at,created_at").gte("created_at", since),
    sb.from("clients").select("status,source,created_at").eq("source", "WhatsApp").gte("created_at", since),
    sb.from("meetings").select("status,starts_at").eq("status", "realizada").gte("starts_at", since),
  ]);
  const c = contacts ?? [];
  const steps = [
    { label: "Te escribieron", n: c.length, hint: "contactos nuevos por WhatsApp" },
    { label: "Eligieron un interés", n: c.filter((x) => x.path).length, hint: "recibieron su audio y el botón para agendar" },
    { label: "Hablaron contigo", n: c.filter((x) => x.handoff_at || x.bot_state === "humano").length, hint: "pasaron a atención personal" },
    { label: "Llamadas realizadas", n: (meets ?? []).length, hint: "marcadas en tu checklist" },
    { label: "Clientes", n: (clients ?? []).filter((x) => x.status === "cliente").length, hint: "llegados por WhatsApp" },
  ];
  const max = Math.max(1, ...steps.map((s) => s.n));
  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Embudo de WhatsApp</h1><p className="muted">Respuestas automáticas con tu voz que llevan cada conversación a una llamada contigo. Tú tomas el control cuando la conversación lo necesita.</p></div>
      </div>
      {!key && <div className="callout"><div><h3>Primero conecta tu WhatsApp</h3><p className="muted">Puedes preparar tus audios y textos ahora; el embudo empieza a responder cuando conectes tu número.</p></div><Link className="btn" href="/admin/whatsapp">Conectar WhatsApp</Link></div>}
      <section className="card-p">
        <div className="card-h"><h2>Tu embudo · últimos 30 días</h2></div>
        <div className="funnel">
          {steps.map((s, i) => (
            <div key={s.label} className="f-step">
              <div className="f-bar"><i style={{ width: `${Math.max(4, (s.n / max) * 100)}%` }} /></div>
              <div className="f-txt"><b>{s.n}</b><span>{s.label}</span><small className="muted">{s.hint}{i > 0 && steps[i - 1].n ? ` · ${Math.round((s.n / steps[i - 1].n) * 100)}% del paso anterior` : ""}</small></div>
            </div>
          ))}
        </div>
      </section>
      <FunnelEditor initial={funnel} />
    </div>
  );
}
