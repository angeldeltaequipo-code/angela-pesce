/* MCP server (Streamable HTTP, stateless JSON responses) for Angela's panel.
   Every database call goes through SECURITY DEFINER functions that check the token. */
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/env";
import { fetchCalendar, isMeeting, type CalEvent } from "@/lib/ics";

type Json = Record<string, unknown>;
const sb = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
const TZ = "America/Santiago";
const DAY = 86400000;
const when = (iso: string) => new Date(iso).toLocaleString("es-CL", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function rpc<T = unknown>(fn: string, args: Json): Promise<T> {
  const { data, error } = await sb().rpc(fn, args);
  if (error) throw new Error(error.message.includes("token inválido") ? "Token inválido o desconectado. Genera uno nuevo en el panel → Conectar Claude." : error.message);
  return data as T;
}

async function calendar(token: string) {
  const url = await rpc<string | null>("mcp_get_setting", { p_token: token, p_key: "ics_url" });
  if (!url) return { events: [] as CalEvent[], note: "El calendario no está conectado (panel → Ajustes)." };
  const { events, error } = await fetchCalendar(url);
  return { events, note: error };
}

type Meeting = { event_uid: string; status: string; notes: string | null; title: string | null; starts_at: string | null; attendee: string | null };
type Client = { id: string; name: string; company: string | null; email: string | null; phone: string | null; status: string; notes: string | null; source: string | null; updated_at: string };
type Post = { id: string; slug: string; title: string; published: boolean; published_at: string | null; updated_at: string; category: string | null };

const S = (props: Json, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });
const str = (description: string, extra: Json = {}) => ({ type: "string", description, ...extra });
const num = (description: string) => ({ type: "number", description });

export const TOOLS = [
  {
    name: "resumen_panel",
    title: "Resumen del panel",
    description: "Estado general del trabajo de Angela: citas de los próximos 7 días, reuniones pasadas sin confirmar, clientes por estado y artículos del blog. Úsalo para saludos, 'cómo voy' o antes de un informe.",
    inputSchema: S({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: "ver_agenda",
    title: "Ver agenda",
    description: "Lista los eventos del Google Calendar de Angela con su link de Meet, invitados y, para reuniones pasadas, si se hicieron. Devuelve el event_uid de cada evento para marcarlo después.",
    inputSchema: S({ dias_adelante: num("Días hacia adelante (por defecto 7, máximo 60)"), dias_atras: num("Días hacia atrás (por defecto 0, máximo 60)") }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "marcar_reunion",
    title: "Marcar reunión",
    description: "Marca en la checklist si una reunión se hizo. Indica event_uid (de ver_agenda) o un texto para buscarla por título o invitado entre las reuniones de los últimos 60 días.",
    inputSchema: S({
      estado: str("Resultado de la reunión", { enum: ["realizada", "no asistió", "reagendada", "pendiente"] }),
      event_uid: str("ID del evento devuelto por ver_agenda"),
      buscar: str("Texto para encontrar la reunión si no tienes el event_uid, ej. nombre del cliente"),
      notas: str("Notas de la reunión (opcional)"),
    }, ["estado"]),
  },
  {
    name: "listar_clientes",
    title: "Listar clientes",
    description: "Lista los clientes y prospectos de Angela con su estado, contacto y notas. Puede filtrar por estado o buscar por nombre, empresa o correo.",
    inputSchema: S({
      estado: str("Filtrar por estado", { enum: ["nuevo", "en conversación", "cliente", "cerrado"] }),
      buscar: str("Texto a buscar"),
    }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "guardar_cliente",
    title: "Crear o actualizar cliente",
    description: "Crea un cliente nuevo (sin id) o actualiza uno existente (con id de listar_clientes). Solo cambia los campos que envíes.",
    inputSchema: S({
      id: str("ID del cliente para actualizar; omítelo para crear uno nuevo"),
      nombre: str("Nombre de la persona"),
      empresa: str("Empresa"),
      correo: str("Correo"),
      telefono: str("Teléfono o WhatsApp con código de país"),
      estado: str("Estado", { enum: ["nuevo", "en conversación", "cliente", "cerrado"] }),
      origen: str("Cómo llegó: WhatsApp, Instagram, LinkedIn, Referido, Charla, Web u Otro"),
      notas: str("Notas; reemplaza las anteriores, así que incluye lo que quieras conservar"),
    }),
  },
  {
    name: "listar_articulos",
    title: "Listar artículos del blog",
    description: "Lista los artículos del blog (publicados y borradores).",
    inputSchema: S({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: "crear_borrador_articulo",
    title: "Crear borrador del blog",
    description: "Guarda un artículo como BORRADOR en el blog de Angela (no se publica; ella lo revisa y publica desde el panel). Escribe en español de Chile, tono profesional y cercano, sin prometer rentabilidades.",
    inputSchema: S({
      titulo: str("Título del artículo"),
      contenido_markdown: str("Cuerpo en Markdown (## subtítulos, listas, negritas)"),
      resumen: str("Resumen de 1 o 2 frases"),
      categoria: str("Categoría", { enum: ["Primeros pasos", "Trading", "Gestión de riesgo", "Psicología", "Finanzas personales", "Análisis semanal"] }),
    }, ["titulo", "contenido_markdown"]),
  },
  {
    name: "informe",
    title: "Informe de trabajo",
    description: "Informe del trabajo de Angela en un período: reuniones (realizadas, no asistió, reagendadas, sin confirmar), clientes nuevos y actualizados, y artículos publicados. Fechas en formato AAAA-MM-DD; por defecto, los últimos 7 días.",
    inputSchema: S({ desde: str("Fecha inicial AAAA-MM-DD"), hasta: str("Fecha final AAAA-MM-DD") }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "ver_viajes",
    title: "Ver accesos de JIFU Viajes y comisiones",
    description: "Lista los accesos al portal JIFU Viajes de Angela (titular, estado, vencimiento) y sus comisiones. Útil para ver qué cuentas vencen pronto o cuánto ha recibido en comisiones.",
    inputSchema: S({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: "ver_equipo",
    title: "Ver comunidad JIFU",
    description: "Lista a las personas de la comunidad JIFU de Angela: tipo (miembro o socio), interés (viajes, salud, educación, comunidad), estado (prospecto, en formación, activo, inactivo) y la fecha de su próximo seguimiento.",
    inputSchema: S({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: "guardar_integrante_equipo",
    title: "Crear o actualizar integrante del equipo",
    description: "Agrega una persona a la comunidad JIFU de Angela (equipo) (sin id) o actualiza una existente (con id de ver_equipo). Solo cambia los campos enviados.",
    inputSchema: S({
      id: str("ID para actualizar; omítelo para crear"),
      nombre: str("Nombre"), telefono: str("WhatsApp con código de país"), correo: str("Correo"), ciudad: str("Ciudad"),
      estado: str("Estado", { enum: ["prospecto", "en formación", "activo", "inactivo"] }),
      proximo_seguimiento: str("Fecha AAAA-MM-DD"),
      notas: str("Notas; reemplazan las anteriores"),
    }),
  },
  {
    name: "ver_whatsapp",
    title: "Ver chats de WhatsApp",
    description: "Lista los chats recientes de WhatsApp de Angela (sincronizados con su WhatsApp Business): nombre, último mensaje, mensajes sin leer y estado del cliente. Úsalo para saber a quién responder o hacer seguimiento.",
    inputSchema: S({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: "solicitar_cambio_sitio",
    title: "Pedir un cambio o mejora del sitio",
    description: "Envía a Angel (quien administra el sitio y el panel) una solicitud de cambio, arreglo o mejora para angelapesce.com o el panel. Úsalo cuando Angela pida modificar textos, fotos, secciones, diseño, precios o funciones. Describe el cambio con detalle: dónde, qué hay hoy y qué debe quedar. No modifica el sitio directamente.",
    inputSchema: S({
      titulo: str("Resumen corto del cambio, ej. 'Cambiar foto de portada'"),
      descripcion: str("Detalle completo: sección o página, qué hay hoy, qué debe quedar, textos exactos si los hay"),
      seccion: str("Dónde: portada, sobre mí, asesorías, viajes, equipo, blog, panel, otro"),
      prioridad: str("Urgencia", { enum: ["baja", "normal", "alta"] }),
    }, ["titulo", "descripcion"]),
  },
  {
    name: "ver_solicitudes",
    title: "Ver solicitudes de cambios",
    description: "Lista las solicitudes de cambios del sitio que Angela ha enviado, con su estado (nueva, en revisión, en progreso, hecha, descartada) y la respuesta de Angel.",
    inputSchema: S({}),
    annotations: { readOnlyHint: true },
  },
];

async function call(name: string, a: Json, token: string): Promise<string> {
  switch (name) {
    case "resumen_panel": {
      const [sum, cal, meets] = await Promise.all([
        rpc<Json>("mcp_summary", { p_token: token }),
        calendar(token),
        rpc<Meeting[]>("mcp_list_meetings", { p_token: token }),
      ]);
      const st = new Map(meets.map((m) => [m.event_uid, m.status]));
      const now = Date.now();
      const next = cal.events.filter((e) => +new Date(e.start) >= now && +new Date(e.start) < now + 7 * DAY);
      const pending = cal.events.filter((e) => isMeeting(e) && +new Date(e.start) < now && +new Date(e.start) > now - 30 * DAY && (st.get(e.uid) ?? "pendiente") === "pendiente");
      return JSON.stringify({
        proximos_7_dias: next.map((e) => ({ cuando: when(e.start), titulo: e.title, meet: e.meet, event_uid: e.uid })),
        reuniones_sin_confirmar_30_dias: pending.map((e) => ({ cuando: when(e.start), titulo: e.title, event_uid: e.uid })),
        ...sum,
        nota: cal.note ?? undefined,
      }, null, 2);
    }
    case "ver_agenda": {
      const fwd = Math.min(60, Math.max(0, Number(a.dias_adelante ?? 7)));
      const back = Math.min(60, Math.max(0, Number(a.dias_atras ?? 0)));
      const [cal, meets] = await Promise.all([calendar(token), rpc<Meeting[]>("mcp_list_meetings", { p_token: token })]);
      const st = new Map(meets.map((m) => [m.event_uid, m]));
      const now = Date.now();
      const ev = cal.events.filter((e) => +new Date(e.start) >= now - back * DAY && +new Date(e.start) < now + fwd * DAY);
      return JSON.stringify({
        nota: cal.note ?? undefined,
        eventos: ev.map((e) => ({
          event_uid: e.uid, cuando: e.allDay ? new Date(e.start).toLocaleDateString("es-CL", { timeZone: TZ }) + " (todo el día)" : when(e.start),
          titulo: e.title, invitados: e.attendees, meet: e.meet,
          estado: +new Date(e.start) < now ? st.get(e.uid)?.status ?? "pendiente" : "próxima",
          notas: st.get(e.uid)?.notes ?? undefined,
        })),
      }, null, 2);
    }
    case "marcar_reunion": {
      let uid = a.event_uid as string | undefined;
      const cal = await calendar(token);
      let ev = uid ? cal.events.find((e) => e.uid === uid) : undefined;
      if (!uid) {
        const q = String(a.buscar ?? "").toLowerCase().trim();
        if (!q) throw new Error("Indica event_uid o un texto en 'buscar'.");
        const now = Date.now();
        const hits = cal.events
          .filter((e) => +new Date(e.start) < now + DAY && +new Date(e.start) > now - 60 * DAY)
          .filter((e) => (e.title + " " + e.attendees.join(" ")).toLowerCase().includes(q))
          .reverse();
        if (!hits.length) throw new Error(`No encontré una reunión que coincida con "${a.buscar}" en los últimos 60 días.`);
        if (hits.length > 1 && new Date(hits[0].start).toDateString() === new Date(hits[1].start).toDateString())
          return JSON.stringify({ aviso: "Hay varias coincidencias el mismo día; vuelve a llamar con event_uid.", opciones: hits.slice(0, 5).map((e) => ({ event_uid: e.uid, cuando: when(e.start), titulo: e.title })) }, null, 2);
        ev = hits[0];
        uid = ev.uid;
      }
      const r = await rpc<Json>("mcp_set_meeting", {
        p_token: token, p_event_uid: uid, p_status: a.estado,
        p_title: ev?.title ?? null, p_starts_at: ev?.start ?? null, p_attendee: ev?.attendees.join(", ") || null, p_notes: a.notas ?? null,
      });
      return JSON.stringify({ ok: true, reunion: ev ? `${ev.title} (${when(ev.start)})` : uid, estado: r.status }, null, 2);
    }
    case "listar_clientes": {
      const r = await rpc<Client[]>("mcp_list_clients", { p_token: token, p_status: a.estado ?? null, p_search: a.buscar ?? null });
      return JSON.stringify({ total: r.length, clientes: r }, null, 2);
    }
    case "guardar_cliente": {
      const r = await rpc<Client>("mcp_upsert_client", {
        p_token: token, p_id: a.id ?? null, p_name: a.nombre ?? null, p_company: a.empresa ?? null, p_email: a.correo ?? null,
        p_phone: a.telefono ?? null, p_status: a.estado ?? null, p_notes: a.notas ?? null, p_source: a.origen ?? null,
      });
      return JSON.stringify({ ok: true, cliente: r }, null, 2);
    }
    case "listar_articulos": {
      const r = await rpc<Post[]>("mcp_list_posts", { p_token: token });
      return JSON.stringify(r.map((p) => ({ ...p, url: p.published ? `/blog/${p.slug}` : undefined })), null, 2);
    }
    case "crear_borrador_articulo": {
      const r = await rpc<Json>("mcp_create_post_draft", {
        p_token: token, p_title: a.titulo, p_content: a.contenido_markdown, p_excerpt: a.resumen ?? null, p_category: a.categoria ?? null,
      });
      return JSON.stringify({ ...r, siguiente_paso: `Angela puede revisarlo y publicarlo en el panel: /admin/editor/${r.id}` }, null, 2);
    }
    case "informe": {
      const to = a.hasta ? new Date(`${a.hasta}T23:59:59-03:00`) : new Date();
      const from = a.desde ? new Date(`${a.desde}T00:00:00-03:00`) : new Date(to.getTime() - 7 * DAY);
      if (isNaN(+from) || isNaN(+to)) throw new Error("Usa fechas en formato AAAA-MM-DD.");
      const [cal, meets, clients, posts] = await Promise.all([
        calendar(token), rpc<Meeting[]>("mcp_list_meetings", { p_token: token }),
        rpc<Client[]>("mcp_list_clients", { p_token: token }), rpc<Post[]>("mcp_list_posts", { p_token: token }),
      ]);
      const st = new Map(meets.map((m) => [m.event_uid, m]));
      const inRange = (d: string | null) => !!d && +new Date(d) >= +from && +new Date(d) <= +to;
      const reuniones = cal.events.filter((e) => isMeeting(e) && inRange(e.start)).map((e) => ({
        cuando: when(e.start), titulo: e.title, estado: +new Date(e.start) > Date.now() ? "próxima" : st.get(e.uid)?.status ?? "pendiente", notas: st.get(e.uid)?.notes ?? undefined,
      }));
      const tally = reuniones.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.estado]: (acc[r.estado] ?? 0) + 1 }), {});
      return JSON.stringify({
        periodo: { desde: from.toLocaleDateString("es-CL", { timeZone: TZ }), hasta: to.toLocaleDateString("es-CL", { timeZone: TZ }) },
        reuniones: { totales: reuniones.length, por_estado: tally, detalle: reuniones },
        clientes: {
          actualizados_en_el_periodo: clients.filter((c) => inRange(c.updated_at)).map((c) => ({ nombre: c.name, empresa: c.company, estado: c.status, notas: c.notes })),
          por_estado: clients.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {}),
        },
        blog: { publicados_en_el_periodo: posts.filter((p) => p.published && inRange(p.published_at)).map((p) => p.title), borradores: posts.filter((p) => !p.published).length },
        nota: cal.note ?? undefined,
      }, null, 2);
    }
    case "ver_viajes":
      return JSON.stringify(await rpc<Json>("mcp_list_travel", { p_token: token }), null, 2);
    case "ver_equipo":
      return JSON.stringify(await rpc<Json>("mcp_list_team", { p_token: token }), null, 2);
    case "guardar_integrante_equipo": {
      const r = await rpc<Json>("mcp_upsert_team", {
        p_token: token, p_id: a.id ?? null, p_name: a.nombre ?? null, p_phone: a.telefono ?? null, p_email: a.correo ?? null,
        p_city: a.ciudad ?? null, p_status: a.estado ?? null, p_next_followup: a.proximo_seguimiento ?? null, p_notes: a.notas ?? null,
      });
      return JSON.stringify({ ok: true, integrante: r }, null, 2);
    }
    case "ver_whatsapp":
      return JSON.stringify(await rpc<Json>("mcp_wa_recent", { p_token: token }), null, 2);
    case "solicitar_cambio_sitio": {
      const r = await rpc<Json>("mcp_create_request", {
        p_token: token, p_title: a.titulo, p_description: a.descripcion, p_area: a.seccion ?? null, p_priority: a.prioridad ?? "normal",
      });
      return JSON.stringify({ ok: true, solicitud: r.title, estado: r.status, nota: "Angel recibirá la solicitud y la verá en su revisión. Puedes seguir su estado con ver_solicitudes o en el panel → Solicitudes." }, null, 2);
    }
    case "ver_solicitudes": {
      const r = await rpc<Json[]>("mcp_list_requests", { p_token: token });
      return JSON.stringify(r, null, 2);
    }
    default:
      throw new Error(`Herramienta desconocida: ${name}`);
  }
}

const INSTRUCTIONS =
  "Eres el asistente del panel de Angela Pesce, trader y asesora de inversiones en Chile. Responde en español de Chile, tono profesional y cercano. " +
  "Usa ver_agenda o resumen_panel antes de marcar reuniones. Para informes usa 'informe'. Los artículos se guardan como borrador; nunca prometas rentabilidades. Si Angela quiere cambiar algo del sitio web o del panel, usa solicitar_cambio_sitio con una descripción detallada.";

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Json };

async function handleOne(msg: Rpc, token: string): Promise<Json | null> {
  const reply = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id ?? null, result });
  const fail = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });
  if (msg.id === undefined || msg.method.startsWith("notifications/")) return null;
  switch (msg.method) {
    case "initialize":
      return reply({
        protocolVersion: (msg.params?.protocolVersion as string) || "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "angela-pesce-panel", title: "Panel de Angela Pesce", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      try {
        const text = await call(name, (msg.params?.arguments as Json) ?? {}, token);
        return reply({ content: [{ type: "text", text }] });
      } catch (e) {
        return reply({ content: [{ type: "text", text: (e as Error).message }], isError: true });
      }
    }
    case "resources/list":
      return reply({ resources: [] });
    case "prompts/list":
      return reply({ prompts: [] });
    default:
      return fail(-32601, `Método no soportado: ${msg.method}`);
  }
}

export async function handleMcp(req: Request, token: string | null): Promise<Response> {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return new Response("Usa POST (MCP Streamable HTTP).", { status: 405, headers: { ...cors, Allow: "POST" } });
  if (!token) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Falta el token" } }, { status: 401, headers: cors });
  try {
    await rpc("mcp_get_setting", { p_token: token, p_key: "__ping__" });
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Token inválido o desconectado" } }, { status: 401, headers: cors });
  }
  let body: Rpc | Rpc[];
  try { body = await req.json(); } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, { status: 400, headers: cors });
  }
  const msgs = Array.isArray(body) ? body : [body];
  const out = (await Promise.all(msgs.map((m) => handleOne(m, token)))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202, headers: cors });
  return Response.json(Array.isArray(body) ? out : out[0], { headers: cors });
}
