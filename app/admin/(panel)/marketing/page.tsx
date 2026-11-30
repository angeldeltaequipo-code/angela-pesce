import { getAdmin, getSetting, type Client } from "@/lib/admin";
import { capiReady } from "@/lib/tracking";
import MarketingSettings from "@/components/admin/MarketingSettings";
import SaleForm from "@/components/admin/SaleForm";

type Ev = { id: string; created_at: string; event: string; button: string | null; source: string | null; from_meta: boolean; utm_campaign: string | null; value: number | null; currency: string | null; sent_to_meta: boolean; client_id: string | null };

const BTN: Record<string, string> = {
  general: "Menú: Agendar por WhatsApp", asesoria: "Portada: Agenda tu asesoría", graficos: "Sección gráficos", sesion: "Sesión inicial",
  mentoria: "Mentoría 1:1", empresa: "Empresas y equipos", llamada: "Cierre: Agendar llamada", consulta: "Botón flotante",
  video: "Sección video", viajes: "Viajes", equipo: "Únete a mi equipo", blog: "Blog", web: "Otro enlace", agenda: "Pasos",
};
const SRC: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", google: "Google", linkedin: "LinkedIn", directo: "Directo" };
const clp = (n: number, c = "CLP") => new Intl.NumberFormat("es-CL", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);
const tz = "America/Santiago";

export default async function Marketing() {
  const { sb } = await getAdmin();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [pixel, ev, cl] = await Promise.all([
    getSetting(sb, "meta_pixel_id"),
    sb.from("track_events").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(2000),
    sb.from("clients").select("id,name,company").order("name"),
  ]);
  const events = (ev.data ?? []) as Ev[];
  const clients = (cl.data ?? []) as Pick<Client, "id" | "name" | "company">[];
  const leads = events.filter((e) => e.event !== "Purchase");
  const sales = events.filter((e) => e.event === "Purchase");
  const metaLeads = leads.filter((e) => e.from_meta).length;
  const revenue = sales.reduce((a, s) => a + Number(s.value || 0), 0);
  const metaRevenue = sales.filter((s) => s.from_meta).reduce((a, s) => a + Number(s.value || 0), 0);

  const count = (arr: Ev[], key: (e: Ev) => string) => Object.entries(arr.reduce<Record<string, number>>((m, e) => { const k = key(e); m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const bySource = count(leads, (e) => e.source || "directo");
  const byButton = count(leads, (e) => e.button || "web");
  const byCampaign = count(leads.filter((e) => e.utm_campaign), (e) => e.utm_campaign!);
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() - (29 - i) * 86400000).toLocaleDateString("en-CA", { timeZone: tz });
    const dl = leads.filter((e) => new Date(e.created_at).toLocaleDateString("en-CA", { timeZone: tz }) === d);
    return { d, all: dl.length, meta: dl.filter((e) => e.from_meta).length };
  });
  const max = Math.max(1, ...days.map((d) => d.all));
  const maxSrc = Math.max(1, ...bySource.map((s) => s[1]));
  const cname = new Map(clients.map((c) => [c.id, c.name]));

  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Marketing</h1><p className="muted">Conversiones de tu sitio y de tus anuncios en Facebook e Instagram · últimos 30 días.</p></div>
        <span className={`pill ${pixel ? "s-cliente" : "s-cerrado"}`}>{pixel ? `Pixel activo · ${pixel}` : "Pixel sin conectar"}</span>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Leads por WhatsApp</span><b>{leads.length}</b><small>clics en botones de contacto</small></div>
        <div className="kpi"><span>Desde Meta</span><b>{metaLeads}</b><small>{leads.length ? Math.round((metaLeads / leads.length) * 100) : 0}% vino de Facebook o Instagram</small></div>
        <div className="kpi"><span>Ventas</span><b>{sales.length}</b><small>{clp(revenue)} en total</small></div>
        <div className="kpi"><span>Ventas desde Meta</span><b>{clp(metaRevenue)}</b><small>{sales.filter((s) => s.from_meta).length} ventas atribuidas</small></div>
      </div>

      <div className="grid-2">
        <section className="card-p">
          <div className="card-h"><h2>Leads por día</h2><span className="legend"><i className="lg-all" />Total <i className="lg-meta" />Meta</span></div>
          <div className="bars" role="img" aria-label="Leads por día en los últimos 30 días">
            {days.map((d) => (
              <div key={d.d} title={`${d.d}: ${d.all} leads (${d.meta} de Meta)`}>
                <span className="b-all" style={{ height: `${(d.all / max) * 100}%` }} />
                <span className="b-meta" style={{ height: `${(d.meta / max) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="bars-x"><span>hace 30 días</span><span>hoy</span></div>
        </section>

        <section className="card-p">
          <h2>¿De dónde llegan?</h2>
          {bySource.length === 0 ? <p className="muted empty-s">Aún no hay clics registrados.</p> : (
            <ul className="hbars">
              {bySource.map(([k, n]) => (
                <li key={k}><span>{SRC[k] ?? k}</span><div><i style={{ width: `${(n / maxSrc) * 100}%` }} className={k === "facebook" || k === "instagram" ? "meta" : ""} /></div><b>{n}</b></li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-p">
          <h2>Botones que más convierten</h2>
          {byButton.length === 0 ? <p className="muted empty-s">Aún no hay clics registrados.</p> : (
            <ul className="rank">{byButton.slice(0, 8).map(([k, n]) => <li key={k}><span>{BTN[k] ?? k}</span><b>{n}</b></li>)}</ul>
          )}
          {byCampaign.length > 0 && (<><h3 className="mini-h">Campañas</h3><ul className="rank">{byCampaign.slice(0, 6).map(([k, n]) => <li key={k}><span>{k}</span><b>{n}</b></li>)}</ul></>)}
        </section>

        <section className="card-p">
          <h2>Registrar una venta</h2>
          <p className="muted small">Cuando un cliente te pague, regístralo aquí. Se guarda en tu panel{capiReady() ? " y se envía a Meta como compra, para que tus anuncios aprendan quién compra." : ". Activa la API de conversiones (abajo) para enviarlo también a Meta."}</p>
          <SaleForm clients={clients} />
          {sales.length > 0 && (
            <ul className="rank">
              {sales.slice(0, 6).map((s) => (
                <li key={s.id}><span>{s.button || "Venta"}{s.client_id && cname.get(s.client_id) ? ` · ${cname.get(s.client_id)}` : ""}<small className="muted"> · {new Date(s.created_at).toLocaleDateString("es-CL", { timeZone: tz })}{s.sent_to_meta ? " · enviada a Meta" : ""}</small></span><b>{clp(Number(s.value), s.currency || "CLP")}</b></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <MarketingSettings pixel={pixel ?? ""} capi={capiReady()} />
    </div>
  );
}
