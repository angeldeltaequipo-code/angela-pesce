/* MCP server (Streamable HTTP, stateless JSON responses) for Angela's panel.
   Every database call goes through SECURITY DEFINER functions that check the token. */
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/env";
import { fetchCalendar, isMeeting, type CalEvent } from "@/lib/ics";
import { revalidatePath } from "next/cache";
import { defaultBlocks, defaultFaq, parseContent, checkContent, SECTIONS, HIDEABLE, type SiteContent } from "@/lib/content";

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
    description: "Envía a Angel (quien administra el sitio) una solicitud para lo que Angela NO puede cambiar sola: fotos, diseño, colores, secciones nuevas, botones o funciones nuevas del sitio o del panel, y arreglos. Los textos, las preguntas frecuentes, ocultar secciones y publicar artículos los haces tú directamente con ver_mi_web, editar_textos_web, editar_preguntas_frecuentes, ocultar_secciones y publicar_articulo: no los pidas a Angel. Describe el cambio con detalle: dónde, qué hay hoy y qué debe quedar.",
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
  {
    name: "ver_mi_web",
    title: "Ver los textos de la web",
    description: "Muestra los textos editables de angelapesce.com por sección (cada uno con su clave), las preguntas frecuentes, las secciones ocultas y los últimos cambios. Úsalo SIEMPRE antes de editar para encontrar la clave correcta del texto que Angela quiere cambiar.",
    inputSchema: S({ seccion: str("Opcional: solo esta sección (" + Object.keys(SECTIONS).join(", ") + ")") }),
    annotations: { readOnlyHint: true },
  },
  {
    name: "editar_textos_web",
    title: "Cambiar textos de la web",
    description: "Cambia uno o varios textos de angelapesce.com y los publica al instante (se ve en la web en menos de un minuto). Usa las claves de ver_mi_web. Solo texto plano, sin HTML; para destacar palabras en cursiva con otra tipografía enciérralas entre asteriscos (*así*). Para volver al texto original de un elemento, envía texto vacío. Reglas: nunca prometer ganancias, ingresos, rentabilidades ni resultados sin riesgo; tono profesional y cercano, tuteando, español de Chile. Antes de cambiar, muéstrale a Angela cómo quedará y confirma con ella.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["cambios"],
      properties: {
        cambios: { type: "array", minItems: 1, items: { type: "object", additionalProperties: false, required: ["clave", "texto"], properties: { clave: str("Clave del texto, ej. hero.2"), texto: str("Texto nuevo; vacío = volver al original") } } },
        nota: str("Qué cambió y por qué (queda en el historial)"),
      },
    },
  },
  {
    name: "editar_preguntas_frecuentes",
    title: "Editar preguntas frecuentes",
    description: "Reemplaza la lista COMPLETA de preguntas frecuentes de la web y la publica al instante. Llama antes a ver_mi_web para partir de la lista actual y no borrar preguntas sin querer. El orden de la lista es el orden en la web. Mismas reglas de contenido que editar_textos_web.",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["preguntas"],
      properties: {
        preguntas: { type: "array", minItems: 1, maxItems: 20, items: { type: "object", additionalProperties: false, required: ["pregunta", "respuesta"], properties: { pregunta: str("Pregunta"), respuesta: str("Respuesta") } } },
        nota: str("Qué cambió (queda en el historial)"),
      },
    },
  },
  {
    name: "ocultar_secciones",
    title: "Ocultar o mostrar secciones",
    description: "Define qué secciones de la web quedan ocultas (también se quita su enlace del menú). Envía la lista completa de secciones a ocultar; lista vacía = mostrar todas. Se pueden ocultar: " + HIDEABLE.join(", ") + ".",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["ocultar"],
      properties: { ocultar: { type: "array", items: { type: "string", enum: HIDEABLE } }, nota: str("Motivo (queda en el historial)") },
    },
  },
  {
    name: "deshacer_cambio_web",
    title: "Deshacer el último cambio de la web",
    description: "Revierte el último cambio de textos, preguntas frecuentes o secciones (vuelve a la versión anterior, o al original si no hay más). Úsalo si Angela no quedó conforme.",
    inputSchema: S({}),
  },
  {
    name: "publicar_articulo",
    title: "Publicar o despublicar un artículo",
    description: "Publica en el blog un artículo (o lo vuelve a borrador). Usa el id de listar_articulos. Antes de publicar, confirma con Angela que revisó el texto.",
    inputSchema: { type: "object", additionalProperties: false, required: ["id", "publicar"], properties: { id: str("ID del artículo"), publicar: { type: "boolean", description: "true = publicar, false = volver a borrador" } } },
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
    case "ver_mi_web": {
      const r = await rpc<{ content: string | null; versiones: Json[] }>("mcp_get_site_content", { p_token: token });
      const content = parseContent(r.content);
      const blocks = defaultBlocks().filter((b) => !a.seccion || b.section === a.seccion);
      const secciones: Record<string, { nombre: string; oculta: boolean; textos: { clave: string; texto: string; editado: boolean }[] }> = {};
      for (const b of blocks) {
        const sec = (secciones[b.section] ??= { nombre: SECTIONS[b.section] ?? b.section, oculta: content.hidden.includes(b.section), textos: [] });
        const t = content.texts[b.key];
        sec.textos.push({ clave: b.key, texto: t ?? b.text, editado: t !== undefined });
      }
      return JSON.stringify({
        secciones,
        preguntas_frecuentes: (content.faq ?? defaultFaq()).map((f) => ({ pregunta: f.q, respuesta: f.a })),
        secciones_ocultas: content.hidden, se_pueden_ocultar: HIDEABLE,
        ultimos_cambios: r.versiones,
        nota: "Lo que no aparece aquí (fotos, diseño, secciones nuevas, el aviso de riesgo del pie de página) se pide a Angel con solicitar_cambio_sitio.",
      }, null, 2);
    }
    case "editar_textos_web":
    case "editar_preguntas_frecuentes":
    case "ocultar_secciones": {
      const cur = parseContent((await rpc<{ content: string | null }>("mcp_get_site_content", { p_token: token })).content);
      const next: SiteContent = { texts: { ...cur.texts }, faq: cur.faq, hidden: [...cur.hidden] };
      if (name === "editar_textos_web") {
        const valid = new Map(defaultBlocks().map((b) => [b.key, b]));
        const cambios = (a.cambios as { clave: string; texto: string }[]) ?? [];
        const bad = cambios.filter((c) => !valid.has(c.clave)).map((c) => c.clave);
        if (bad.length) throw new Error(`Estas claves no existen: ${bad.join(", ")}. Revisa las claves con ver_mi_web.`);
        for (const c of cambios) {
          const t = String(c.texto ?? "").replace(/<[^>]*>/g, "").trim();
          if (!t || t === valid.get(c.clave)!.text) delete next.texts[c.clave];
          else next.texts[c.clave] = t;
        }
      } else if (name === "editar_preguntas_frecuentes") {
        next.faq = ((a.preguntas as { pregunta: string; respuesta: string }[]) ?? []).map((p) => ({ q: String(p.pregunta).replace(/<[^>]*>/g, "").trim(), a: String(p.respuesta).replace(/<[^>]*>/g, "").trim() })).filter((f) => f.q && f.a);
        if (!next.faq.length) throw new Error("La lista de preguntas quedó vacía.");
      } else {
        next.hidden = ((a.ocultar as string[]) ?? []).filter((h) => HIDEABLE.includes(h));
      }
      const problem = checkContent(next);
      if (problem) throw new Error(problem);
      await rpc("mcp_set_site_content", { p_token: token, p_content: JSON.stringify(next), p_note: (a.nota as string) ?? name.replace(/_/g, " ") });
      revalidatePath("/"); revalidatePath("/claro");
      return JSON.stringify({ ok: true, publicado: true, ver: "https://www.angelapesce.com", nota: "Cambio publicado; se ve en la web en menos de un minuto. Si no le gusta, usa deshacer_cambio_web." }, null, 2);
    }
    case "deshacer_cambio_web": {
      const r = await rpc<string>("mcp_undo_site_content", { p_token: token });
      revalidatePath("/"); revalidatePath("/claro");
      return JSON.stringify({ ok: true, ahora: r === "original" ? "La web volvió a sus textos originales." : "La web volvió a la versión anterior." });
    }
    case "publicar_articulo": {
      const r = await rpc<Json>("mcp_publish_post", { p_token: token, p_id: a.id, p_publish: a.publicar });
      revalidatePath("/"); revalidatePath("/blog"); revalidatePath(`/blog/${r.slug}`);
      return JSON.stringify({ ...r, url: r.publicado ? `https://www.angelapesce.com/blog/${r.slug}` : undefined }, null, 2);
    }
    default:
      throw new Error(`Herramienta desconocida: ${name}`);
  }
}

const INSTRUCTIONS =
  "Eres el asistente del panel de Angela Pesce, trader y asesora de inversiones en Chile. Responde en español de Chile, tono profesional y cercano. " +
  "Usa ver_agenda o resumen_panel antes de marcar reuniones. Para informes usa 'informe'. Nunca prometas rentabilidades, ingresos ni resultados. " +
  "Angela es autónoma con su web: los textos, las preguntas frecuentes y qué secciones se muestran los cambias tú directamente (ver_mi_web → editar_textos_web / editar_preguntas_frecuentes / ocultar_secciones), y puedes publicar artículos del blog (publicar_articulo). Muéstrale el texto final y confírmalo con ella antes de publicar; si no le gusta, deshacer_cambio_web. " +
  "Solo usa solicitar_cambio_sitio para lo que no puedes hacer tú: fotos, diseño, secciones o funciones nuevas y arreglos.";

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
        serverInfo: { name: "angela-pesce-panel", title: "Panel de Angela Pesce", version: "1.1.0" },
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
