/* Minimal reader for Google Calendar's private iCal feed (no OAuth needed) */

export type CalEvent = {
  uid: string;
  title: string;
  start: string; // ISO
  end: string | null;
  allDay: boolean;
  description: string;
  location: string;
  meet: string | null;
  attendees: string[];
};

const unfold = (s: string) => s.replace(/\r?\n[ \t]/g, "");
const unescape = (s: string) => s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");

/* Offset (minutes) of a named zone at a given UTC instant */
function tzOffset(tz: string, utcMs: number) {
  try {
    const p = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(new Date(utcMs));
    const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
    return (Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - utcMs) / 60000;
  } catch {
    return 0;
  }
}

function parseDate(params: string, value: string): { iso: string; allDay: boolean } {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return { iso: new Date(value).toISOString(), allDay: false };
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h) return { iso: `${y}-${mo}-${d}T12:00:00.000Z`, allDay: true };
  const naive = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  if (z) return { iso: new Date(naive).toISOString(), allDay: false };
  const tz = params.match(/TZID=([^;:]+)/)?.[1] || "America/Santiago";
  const off = tzOffset(tz, naive);
  return { iso: new Date(naive - off * 60000).toISOString(), allDay: false };
}

export function parseIcs(text: string): CalEvent[] {
  const out: CalEvent[] = [];
  const body = unfold(text);
  for (const block of body.split("BEGIN:VEVENT").slice(1)) {
    const lines = block.split(/\r?\n/);
    const ev: Partial<CalEvent> & { attendees: string[] } = { attendees: [], description: "", location: "", meet: null, end: null };
    let status = "";
    for (const line of lines) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      const head = line.slice(0, i), val = line.slice(i + 1);
      const [name, ...rest] = head.split(";");
      const params = rest.join(";");
      if (name === "UID") ev.uid = val;
      else if (name === "SUMMARY") ev.title = unescape(val);
      else if (name === "DTSTART") { const d = parseDate(params, val); ev.start = d.iso; ev.allDay = d.allDay; }
      else if (name === "DTEND") ev.end = parseDate(params, val).iso;
      else if (name === "DESCRIPTION") ev.description = unescape(val);
      else if (name === "LOCATION") ev.location = unescape(val);
      else if (name === "STATUS") status = val;
      else if (name === "X-GOOGLE-CONFERENCE") ev.meet = val;
      else if (name === "ATTENDEE") {
        const cn = params.match(/CN=("?)([^";]+)\1/)?.[2];
        const mail = val.replace(/^mailto:/i, "");
        if (cn || mail) ev.attendees.push(cn && cn !== mail ? `${cn} <${mail}>` : mail);
      }
    }
    if (!ev.meet) ev.meet = (ev.description + " " + ev.location).match(/https:\/\/meet\.google\.com\/[a-z0-9-]+/i)?.[0] ?? null;
    if (ev.uid && ev.start && status !== "CANCELLED") {
      // recurring instances share a UID; make it unique per occurrence
      out.push({ ...(ev as CalEvent), uid: `${ev.uid}#${ev.start}`, title: ev.title || "Sin título" });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

export async function fetchCalendar(url: string | null | undefined): Promise<{ events: CalEvent[]; error: string | null }> {
  if (!url) return { events: [], error: null };
  try {
    const res = await fetch(url, { next: { revalidate: 120 } });
    if (!res.ok) return { events: [], error: `Google Calendar respondió ${res.status}. Revisa el enlace en Ajustes.` };
    return { events: parseIcs(await res.text()), error: null };
  } catch {
    return { events: [], error: "No se pudo leer el calendario. Revisa el enlace en Ajustes." };
  }
}

/* Events that look like client meetings: have a Meet link or other attendees */
export const isMeeting = (e: CalEvent) => Boolean(e.meet) || e.attendees.length > 1;
