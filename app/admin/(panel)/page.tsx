import Link from "next/link";
import { getAdmin, getCalendar, fmtDay, fmtTime, type Client, type Meeting } from "@/lib/admin";
import { isMeeting } from "@/lib/ics";
import MeetingCheck from "@/components/admin/MeetingCheck";

const DAY = 86400000;
const tz = "America/Santiago";
const dayKey = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: tz });

export default async function Resumen() {
  const { sb, user } = await getAdmin();
  const [cal, cl, mt, posts, tokens] = await Promise.all([
    getCalendar(sb),
    sb.from("clients").select("*").order("updated_at", { ascending: false }),
    sb.from("meetings").select("*"),
    sb.from("posts").select("id,published"),
    sb.from("api_tokens").select("id", { count: "exact", head: true }),
  ]);
  const clients = (cl.data ?? []) as Client[];
  const meetings = new Map(((mt.data ?? []) as Meeting[]).map((m) => [m.event_uid, m]));
  const now = Date.now();

  const upcoming = cal.events.filter((e) => +new Date(e.start) >= now - 3600000 && +new Date(e.start) < now + 7 * DAY);
  const past = cal.events
    .filter((e) => isMeeting(e) && +new Date(e.start) < now && +new Date(e.start) > now - 30 * DAY)
    .reverse();
  const pending = past.filter((e) => (meetings.get(e.uid)?.status ?? "pendiente") === "pendiente");
  const monthStart = new Date(new Date().toLocaleDateString("en-CA", { timeZone: tz }).slice(0, 8) + "01T00:00:00");
  const doneMonth = [...meetings.values()].filter((m) => m.status === "realizada" && m.starts_at && new Date(m.starts_at) >= monthStart).length;
  const active = clients.filter((c) => c.status !== "cerrado").length;
  const published = (posts.data ?? []).filter((p) => p.published).length;

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now + i * DAY);
    const k = dayKey(d);
    return { d, n: cal.events.filter((e) => dayKey(e.start) === k).length, today: i === 0 };
  });

  const hour = Number(new Date().toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit" }));
  const hi = hour < 12 ? "Buenos días" : hour < 20 ? "Buenas tardes" : "Buenas noches";
  const name = (user.user_metadata?.full_name as string | undefined)?.split(" ")[0] || "Angela";

  return (
    <div className="dash">
      <div className="dash-head">
        <div>
          <h1>{hi}, {name}</h1>
          <p className="muted">
            {upcoming.length ? `Tienes ${upcoming.length} ${upcoming.length === 1 ? "evento" : "eventos"} en los próximos 7 días` : "No tienes eventos en los próximos 7 días"}
            {pending.length > 0 && ` · ${pending.length} ${pending.length === 1 ? "reunión por confirmar" : "reuniones por confirmar"}`}
          </p>
        </div>
        <div className="row-a">
          <Link className="out" href="/admin/clientes?nuevo=1">+ Cliente</Link>
          <Link className="btn" href="/admin/editor/nuevo">+ Artículo</Link>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Próximos 7 días</span><b>{upcoming.length}</b><small>eventos en agenda</small></div>
        <div className="kpi"><span>Meets realizados</span><b>{doneMonth}</b><small>este mes</small></div>
        <div className="kpi"><span>Clientes activos</span><b>{active}</b><small>{clients.length} en total</small></div>
        <div className="kpi"><span>Artículos</span><b>{published}</b><small>publicados en el blog</small></div>
      </div>

      {!cal.connected && (
        <div className="callout">
          <div>
            <h3>Conecta tu Google Calendar</h3>
            <p className="muted">Pega el enlace privado de tu calendario y aquí verás tus citas y la checklist de cada reunión.</p>
          </div>
          <Link className="btn" href="/admin/ajustes">Conectar calendario</Link>
        </div>
      )}
      {cal.error && <div className="callout warn"><p>{cal.error}</p></div>}

      <div className="grid-2">
        <section className="card-p">
          <div className="card-h"><h2>Próximas citas</h2><Link href="/admin/agenda">Ver agenda →</Link></div>
          <div className="weekstrip">
            {week.map((w) => (
              <div key={w.d.toISOString()} className={w.today ? "today" : ""}>
                <small>{w.d.toLocaleDateString("es-CL", { timeZone: tz, weekday: "short" })}</small>
                <b>{w.d.toLocaleDateString("es-CL", { timeZone: tz, day: "numeric" })}</b>
                <span className="dots">{Array.from({ length: Math.min(w.n, 4) }, (_, i) => <i key={i} />)}</span>
              </div>
            ))}
          </div>
          {upcoming.length === 0 ? (
            <p className="muted empty-s">{cal.connected ? "Sin citas esta semana." : "Conecta tu calendario para ver tus citas."}</p>
          ) : (
            <ul className="evlist">
              {upcoming.slice(0, 6).map((e) => (
                <li key={e.uid}>
                  <div className="when"><b>{e.allDay ? "Todo el día" : fmtTime(e.start)}</b><small>{fmtDay(e.start)}</small></div>
                  <div className="what"><b>{e.title}</b>{e.attendees.length > 0 && <small>{e.attendees.filter((a) => !a.includes(user.email ?? "@@")).join(", ")}</small>}</div>
                  {e.meet && <a className="out sm" href={e.meet} target="_blank" rel="noopener">Entrar al Meet</a>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-p">
          <div className="card-h"><h2>Checklist de reuniones</h2><Link href="/admin/agenda?vista=checklist">Ver todas →</Link></div>
          <p className="muted small">Marca qué reuniones de los últimos 30 días se hicieron.</p>
          {past.length === 0 ? (
            <p className="muted empty-s">Aquí aparecerán tus reuniones con Meet ya pasadas.</p>
          ) : (
            <ul className="checklist">
              {[...pending, ...past.filter((e) => !pending.includes(e))].slice(0, 6).map((e) => (
                <li key={e.uid}>
                  <div><b>{e.title}</b><small className="muted">{fmtDay(e.start)} · {e.allDay ? "todo el día" : fmtTime(e.start)}</small></div>
                  <MeetingCheck uid={e.uid} title={e.title} start={e.start} attendee={e.attendees.join(", ") || null} status={meetings.get(e.uid)?.status ?? "pendiente"} compact />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-p">
          <div className="card-h"><h2>Clientes recientes</h2><Link href="/admin/clientes">Ver todos →</Link></div>
          {clients.length === 0 ? (
            <p className="muted empty-s">Aún no registras clientes. Agrega a quienes te escriben por WhatsApp para darles seguimiento.</p>
          ) : (
            <ul className="clist">
              {clients.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <span className="av">{c.name.slice(0, 1).toUpperCase()}</span>
                  <div><b>{c.name}</b><small className="muted">{c.company || c.email || c.phone || "Sin datos de contacto"}</small></div>
                  <span className={`pill s-${c.status.replace(/\s/g, "-")}`}>{c.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`card-p ${tokens.count ? "" : "claude-cta"}`}>
          <div className="card-h"><h2>Tu Claude</h2><Link href="/admin/claude">{tokens.count ? "Administrar →" : ""}</Link></div>
          {tokens.count ? (
            <>
              <p className="muted">Claude está conectado a tu panel. Puedes pedirle cosas como:</p>
              <ul className="ideas">
                <li>«¿Qué reuniones tengo esta semana?»</li>
                <li>«Marca como realizada la reunión de hoy con Juan»</li>
                <li>«Escribe un borrador para el blog sobre gestión de riesgo»</li>
                <li>«Dame un informe de mis clientes y reuniones del mes»</li>
              </ul>
            </>
          ) : (
            <>
              <p>Conecta tu Claude para que lea tu agenda, actualice tus clientes, marque tus reuniones y te arme informes de tu trabajo.</p>
              <Link className="btn" href="/admin/claude">Conectar mi Claude</Link>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
