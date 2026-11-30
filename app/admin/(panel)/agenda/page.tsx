import Link from "next/link";
import { getAdmin, getCalendar, fmtTime, type Meeting } from "@/lib/admin";
import { isMeeting, type CalEvent } from "@/lib/ics";
import MeetingCheck from "@/components/admin/MeetingCheck";

const DAY = 86400000;
const tz = "America/Santiago";
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz });
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { timeZone: tz, weekday: "long", day: "numeric", month: "long" });

function group(events: CalEvent[]) {
  const m = new Map<string, CalEvent[]>();
  for (const e of events) m.set(dayKey(e.start), [...(m.get(dayKey(e.start)) ?? []), e]);
  return [...m.values()];
}

export default async function Agenda({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  const check = vista === "checklist";
  const { sb } = await getAdmin();
  const [cal, mt] = await Promise.all([getCalendar(sb), sb.from("meetings").select("*")]);
  const meetings = new Map(((mt.data ?? []) as Meeting[]).map((m) => [m.event_uid, m]));
  const now = Date.now();

  const upcoming = cal.events.filter((e) => +new Date(e.start) >= now - 3600000 && +new Date(e.start) < now + 30 * DAY);
  const past = cal.events.filter((e) => isMeeting(e) && +new Date(e.start) < now && +new Date(e.start) > now - 60 * DAY).reverse();
  const counts = { realizada: 0, "no asistió": 0, reagendada: 0, pendiente: 0 } as Record<string, number>;
  past.forEach((e) => { const s = meetings.get(e.uid)?.status ?? "pendiente"; counts[s] = (counts[s] ?? 0) + 1; });

  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Agenda</h1><p className="muted">Tus citas de Google Calendar y el seguimiento de cada reunión.</p></div>
        <div className="seg">
          <Link href="/admin/agenda" className={!check ? "on" : ""}>Próximas</Link>
          <Link href="/admin/agenda?vista=checklist" className={check ? "on" : ""}>Checklist de reuniones</Link>
        </div>
      </div>

      {!cal.connected && (
        <div className="callout">
          <div><h3>Tu calendario aún no está conectado</h3><p className="muted">Se conecta en un minuto con el enlace privado de Google Calendar.</p></div>
          <Link className="btn" href="/admin/ajustes">Conectar calendario</Link>
        </div>
      )}
      {cal.error && <div className="callout warn"><p>{cal.error}</p></div>}

      {!check ? (
        upcoming.length === 0 ? (
          <p className="muted empty-s">{cal.connected ? "No tienes eventos en los próximos 30 días." : ""}</p>
        ) : (
          <div className="days">
            {group(upcoming).map((evs) => (
              <section key={evs[0].start} className="card-p">
                <h3 className="day-h">{dayLabel(evs[0].start)}</h3>
                <ul className="evlist">
                  {evs.map((e) => (
                    <li key={e.uid}>
                      <div className="when"><b>{e.allDay ? "Todo el día" : fmtTime(e.start)}</b>{e.end && !e.allDay && <small>hasta {fmtTime(e.end)}</small>}</div>
                      <div className="what"><b>{e.title}</b>{e.attendees.length > 0 && <small>{e.attendees.join(", ")}</small>}</div>
                      {e.meet && <a className="out sm" href={e.meet} target="_blank" rel="noopener">Entrar al Meet</a>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )
      ) : (
        <>
          <div className="kpis">
            <div className="kpi"><span>Realizadas</span><b>{counts.realizada}</b><small>últimos 60 días</small></div>
            <div className="kpi"><span>No asistieron</span><b>{counts["no asistió"]}</b><small>últimos 60 días</small></div>
            <div className="kpi"><span>Reagendadas</span><b>{counts.reagendada}</b><small>últimos 60 días</small></div>
            <div className="kpi"><span>Por confirmar</span><b>{counts.pendiente}</b><small>márcalas abajo</small></div>
          </div>
          {past.length === 0 ? (
            <p className="muted empty-s">Aquí aparecerán tus reuniones con Meet o con invitados de los últimos 60 días.</p>
          ) : (
            <section className="card-p">
              <ul className="checklist big">
                {past.map((e) => (
                  <li key={e.uid}>
                    <div>
                      <b>{e.title}</b>
                      <small className="muted">{dayLabel(e.start)} · {e.allDay ? "todo el día" : fmtTime(e.start)}{e.attendees.length > 0 && ` · ${e.attendees.join(", ")}`}</small>
                    </div>
                    <MeetingCheck uid={e.uid} title={e.title} start={e.start} attendee={e.attendees.join(", ") || null} status={meetings.get(e.uid)?.status ?? "pendiente"} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
