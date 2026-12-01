/* WhatsApp sales funnel: welcome audio → menu → path audio + "book a call" button → hand-off to Angela → follow-up */
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/env";
import { D360, type Row } from "@/lib/whatsapp";

export type Step = { text: string; audio: string | null };
export type PathOpt = Step & { id: string; title: string; desc: string; keywords: string };
export type Funnel = {
  enabled: boolean;
  calendar_url: string;
  cta_label: string;
  welcome: Step;
  menu_text: string;
  options: PathOpt[];
  handoff_text: string;
  followup: Step & { enabled: boolean; hours: number };
};

export const DEFAULT_FUNNEL: Funnel = {
  enabled: false,
  calendar_url: "",
  cta_label: "Agendar llamada",
  welcome: {
    text: "¡Hola! 👋 Soy Angela Pesce. Gracias por escribirme. Te dejé un audio para presentarme. Cuéntame qué te interesa y te ayudo al tiro 👇",
    audio: null,
  },
  menu_text: "Elige la opción que más se acerque a lo que buscas:",
  options: [
    { id: "asesoria", title: "Asesoría para mí", desc: "Aprender a invertir con un plan", keywords: "asesoría,asesoria,sesión,sesion,mentoría,mentoria,invertir,trading,aprender,gráficos,graficos", text: "Perfecto. Partimos con una videollamada por Meet donde vemos tu situación, tus metas y por dónde empezar. Elige el día y la hora que te acomoden 👇", audio: null },
    { id: "empresa", title: "Taller para mi empresa", desc: "Charlas y talleres para equipos", keywords: "empresa,taller,charla,equipo de trabajo,directivos,corporativo", text: "¡Buenísimo! Armo talleres y charlas de educación financiera adaptados a cada empresa. Agendemos una llamada corta para conocer a tu equipo y lo que necesitan 👇", audio: null },
    { id: "viajes", title: "Viajes JIFU", desc: "Hoteles, cruceros y vuelos con tarifa miembro", keywords: "viaje,viajes,portal,hotel,resort,crucero,vuelo,vacaciones", text: "¡Me encanta! Te muestro cómo funciona JIFU Viajes y cuánto podrías ahorrar en tu próximo viaje en una llamada corta. Elige tu horario 👇", audio: null },
    { id: "equipo", title: "Comunidad JIFU", desc: "Membresía de viajes, salud y educación", keywords: "jifu,equipo,comunidad,sumarme,unirme,membresía,membresia,negocio,emprender,salud,bienestar,producto", text: "¡Qué bueno que te interese! Te explico la membresía JIFU (viajes, salud, educación y comunidad) y cómo te acompaño en una llamada sin compromiso. Elige tu horario 👇", audio: null },
  ],
  handoff_text: "¡Gracias por tu mensaje! Ya le avisé a Angela y te responde personalmente en breve 🤍",
  followup: { enabled: true, hours: 4, text: "Hola de nuevo 👋 ¿Pudiste ver los horarios? Si ninguno te acomoda, respóndeme por aquí y lo coordinamos.", audio: null },
};

export function mergeFunnel(raw: string | null | undefined): Funnel {
  try {
    const f = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_FUNNEL, ...f, welcome: { ...DEFAULT_FUNNEL.welcome, ...f.welcome }, followup: { ...DEFAULT_FUNNEL.followup, ...f.followup }, options: Array.isArray(f.options) && f.options.length ? f.options : DEFAULT_FUNNEL.options };
  } catch {
    return DEFAULT_FUNNEL;
  }
}

const sb = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
const HUMAN = /\b(angela|humano|persona|hablar contigo|llamar|llámame|llamame)\b/i;
const MENU = /^(men[uú]|opciones|inicio|empezar|hola|buenas|buenos d[ií]as|buenas tardes|info|informaci[oó]n)\W*$/i;

type Ctx = { funnel: string | null; api_key: string | null; contact: { wa_id: string; bot_state: string | null; bot_paused: boolean; path: string | null } | null };

async function send(key: string, to: string, payload: Record<string, unknown>) {
  const r = await fetch(`${D360}/messages`, {
    method: "POST", headers: { "D360-API-KEY": key, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, ...payload }),
  });
  const j = await r.json().catch(() => ({}));
  return r.ok ? (j?.messages?.[0]?.id as string | undefined) ?? `bot-${Date.now()}-${Math.random()}` : null;
}

class Out {
  rows: Row[] = [];
  constructor(private key: string, private to: string) {}
  private log(id: string | null, type: string, body: string, media?: string | null) {
    if (id) this.rows.push({ kind: "msg", id, wa_id: this.to, direction: "out", via: "bot", type, body, ts: new Date(Date.now() + this.rows.length).toISOString(), media_url: media ?? undefined });
  }
  async audio(url: string | null) {
    if (!url) return;
    this.log(await send(this.key, this.to, { type: "audio", audio: { link: url } }), "audio", "🎤 Audio de Angela", url);
  }
  async text(t: string) {
    if (!t?.trim()) return;
    this.log(await send(this.key, this.to, { type: "text", text: { body: t } }), "text", t);
  }
  async cta(t: string, label: string, url: string) {
    if (!url) return this.text(t);
    const id = await send(this.key, this.to, { type: "interactive", interactive: { type: "cta_url", body: { text: t }, action: { name: "cta_url", parameters: { display_text: label.slice(0, 20), url } } } });
    if (id) this.log(id, "interactive", `${t}\n[${label}]`);
    else await this.text(`${t}\n${url}`);
  }
  async menu(f: Funnel) {
    const rows = f.options.slice(0, 10).map((o) => ({ id: `path:${o.id}`, title: o.title.slice(0, 24), description: o.desc.slice(0, 72) }));
    const id = await send(this.key, this.to, {
      type: "interactive",
      interactive: { type: "list", body: { text: f.menu_text }, action: { button: "Ver opciones", sections: [{ title: "¿Qué te interesa?", rows }] } },
    });
    if (id) this.log(id, "interactive", `${f.menu_text}\n${f.options.map((o) => `• ${o.title}`).join("\n")}`);
    else await this.text(`${f.menu_text}\n${f.options.map((o, i) => `${i + 1}. ${o.title}`).join("\n")}`);
  }
}

async function runPath(out: Out, f: Funnel, opt: PathOpt) {
  await out.audio(opt.audio);
  await out.cta(opt.text, f.cta_label, f.calendar_url);
}

function detectPath(f: Funnel, text: string): PathOpt | undefined {
  const t = text.toLowerCase();
  const n = Number(t.trim());
  if (Number.isInteger(n) && n >= 1 && n <= f.options.length) return f.options[n - 1];
  return f.options.find((o) => o.keywords.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean).some((k) => t.includes(k)));
}

/* Runs after each webhook: decides the bot reply for every inbound message */
export async function runBot(secret: string, rows: Row[]) {
  const db = sb();
  const inbound = rows.filter((r): r is Extract<Row, { kind: "msg" }> => r.kind === "msg" && r.direction === "in");
  for (const m of inbound) {
    const { data, error } = await db.rpc("wa_bot_context", { p_secret: secret, p_wa_id: m.wa_id });
    if (error || !data) continue;
    const ctx = data as Ctx;
    const f = mergeFunnel(ctx.funnel);
    const c = ctx.contact;
    if (!f.enabled || !ctx.api_key || !c || c.bot_paused || c.bot_state === "humano") continue;
    const out = new Out(ctx.api_key, c.wa_id);
    const upd = (state: string, path?: string | null, handoff = false) =>
      db.rpc("wa_bot_update", { p_secret: secret, p_wa_id: c.wa_id, p_state: state, p_path: path ?? null, p_followup: false, p_handoff: handoff });

    const chosen = m.reply_id?.startsWith("path:") ? f.options.find((o) => `path:${o.id}` === m.reply_id) : undefined;
    if (chosen) {
      await runPath(out, f, chosen);
      await upd("ruta", chosen.id);
    } else if (!c.bot_state) {
      const guess = detectPath(f, m.body);
      if (guess) {
        await out.audio(f.welcome.audio);
        await runPath(out, f, guess);
        await upd("ruta", guess.id);
      } else {
        await out.audio(f.welcome.audio);
        await out.text(f.welcome.text);
        await out.menu(f);
        await upd("menu");
      }
    } else if (MENU.test(m.body.trim())) {
      await out.menu(f);
      await upd("menu");
    } else if (c.bot_state === "menu" && detectPath(f, m.body) && !HUMAN.test(m.body)) {
      const g = detectPath(f, m.body)!;
      await runPath(out, f, g);
      await upd("ruta", g.id);
    } else {
      await out.text(f.handoff_text);
      await upd("humano", null, true);
    }
    if (out.rows.length) await db.rpc("wa_ingest", { p_secret: secret, p_rows: out.rows });
  }
}

/* Hourly: reminder for people who got the booking button but went quiet (inside WhatsApp's 24 h window) */
export async function runFollowups(secret: string) {
  const db = sb();
  const first = await db.rpc("wa_bot_context", { p_secret: secret, p_wa_id: "0" });
  if (first.error) return { ok: false, error: first.error.message };
  const f = mergeFunnel((first.data as Ctx).funnel);
  const key = (first.data as Ctx).api_key;
  if (!f.enabled || !f.followup.enabled || !key) return { ok: true, sent: 0 };
  const due = await db.rpc("wa_followup_due", { p_secret: secret, p_hours: f.followup.hours });
  let sent = 0;
  for (const wa of (due.data as string[] | null) ?? []) {
    const out = new Out(key, wa);
    await out.audio(f.followup.audio);
    await out.cta(f.followup.text, f.cta_label, f.calendar_url);
    await db.rpc("wa_bot_update", { p_secret: secret, p_wa_id: wa, p_state: null, p_path: null, p_followup: true, p_handoff: false });
    if (out.rows.length) await db.rpc("wa_ingest", { p_secret: secret, p_rows: out.rows });
    sent++;
  }
  return { ok: true, sent };
}
