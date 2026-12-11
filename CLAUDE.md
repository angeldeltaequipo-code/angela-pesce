# Web de Angela Pesce: guía para Claude Code

Sitio de marca personal de Angela Pesce, trader chilena que asesora en trading e inversión a personas, emprendedores y empresas. Todo el contenido va en español de Chile, tuteando, con un tono profesional y cercano, sin enfocarse en un solo género.

## Stack
Next.js 15 (App Router, TypeScript) + Supabase (Postgres, login con Google, storage `blog`) en Vercel.

## Dónde se cambia cada cosa
- **WhatsApp y enlace de agenda:** variables de entorno de Vercel `NEXT_PUBLIC_WHATSAPP` y `NEXT_PUBLIC_CALENDAR_URL` (en local, `.env.local`). Nunca dejarlas escritas en el código.
- **Textos de la landing:** `content/landing-top.html` (desde el header hasta las asesorías e Instagram) y `content/landing-bottom.html` (preguntas frecuentes, CTA final y footer). Son fragmentos HTML, no JSX.
- **Mensajes de WhatsApp por botón:** objeto `MSG` en `public/landing.js`. Cada botón tiene `data-book="clave"` y abre WhatsApp con el mensaje de esa clave.
- **Interacciones de la landing** (cinta de mercados, gráficos): `public/landing.js`. Toma su configuración de `window.__ANGELA_CONFIG`, que inyecta `app/page.tsx`.
- **Estilos:** `app/landing.css` (variables de diseño y landing) y `app/site.css` (blog y panel).
- **Fotos:** `public/img/`: `hero.jpg` en 4:5, `about.jpg` en 1:1, y `g1.jpg` a `g4.jpg` en 4:5 (galería de Instagram).
- **Categorías del blog:** constante `CATS` en `components/PostEditor.tsx`.
- **Acceso al panel:** `ADMIN_EMAILS` (en Vercel) más la tabla `admins` de Supabase. El correo tiene que estar en los dos.

## Panel (/admin) y conector MCP
- Páginas del panel en `app/admin/(panel)/`: resumen, agenda (checklist de reuniones), clientes, blog, conectar Claude y ajustes. El login está en `app/admin/login`.
- Fondo animado de universo: `components/Universe.tsx`.
- La agenda se lee del enlace iCal privado de Google Calendar guardado en la tabla `settings` (`ics_url`); el lector está en `lib/ics.ts`.
- Servidor MCP: `lib/mcp.ts`, expuesto en `/api/mcp/<token>` (o `/api/mcp` con `Authorization: Bearer <token>`). Cada herramienta llama funciones `mcp_*` de Postgres que validan el token (solo se guarda su hash en `api_tokens`).
- Esquema del panel: `supabase/panel.sql` (ejecutar después de `schema.sql`).
- Viajes y Equipo: páginas `app/admin/(panel)/viajes` (cuentas del portal de viajes y comisiones) y `app/admin/(panel)/equipo` (integrantes y seguimientos); tablas en `supabase/negocio.sql`. En la landing, secciones `#viajes` y `#equipo`: sin cifras de ingresos y con aviso de resultados.
- Cambios y mejoras: Angela pide cambios desde el panel (`/admin/solicitudes`) o desde su Claude (herramienta MCP `solicitar_cambio_sitio`); quedan en la tabla `change_requests`. Al implementarlos, actualizar `status` y `response` de cada solicitud.
- WhatsApp: bandeja en `app/admin/(panel)/whatsapp` vía 360dialog (coexistencia con la app de WhatsApp Business). La API key se guarda en `settings.wa_api_key` (la pega Angela; nunca en el código). El webhook entra por `/api/whatsapp/webhook/<secreto>` → `lib/whatsapp.ts` normaliza → función `wa_ingest` (tablas `wa_contacts`, `wa_messages`; crea el cliente si no existe). Enviar: `/api/whatsapp/send` (solo dentro de 24 h del último mensaje del contacto).
- JIFU: Angela trabaja con JIFU (membresía de viajes, salud, educación y comunidad). Su tienda: `site.jifu` en `lib/config.ts` (https://shop.jifu.com/angelapesce). Secciones `#viajes` (JIFU Viajes) y `#equipo` (Comunidad JIFU) en la landing; en el panel, «JIFU Viajes» y «Comunidad JIFU» (columnas `kind` miembro/socio y `pillar` en `supabase/jifu.sql`). Citar solo datos públicos de JIFU (p. ej. el ahorro promedio 20–35% en hoteles «según JIFU») y nunca ingresos.
- Embudo de WhatsApp: `lib/funnel.ts` (bot con audios de Angela: bienvenida → menú → ruta con audio + botón de agenda → paso a Angela → seguimiento). Config en `settings.wa_funnel` (JSON), editor en `app/admin/(panel)/embudo`, audios en el bucket público `audios`. El webhook llama `runBot` con `after()`; el seguimiento corre cada hora por pg_cron → `/api/whatsapp/cron/<secreto>`. El bot se detiene en un chat cuando Angela responde (desde el teléfono o el panel) o cuando la persona escribe algo propio. Esquema: `supabase/embudo.sql`.
- Marketing: página `app/admin/(panel)/marketing`, tabla `track_events` (`supabase/marketing.sql`). El ID del Pixel de Meta se guarda en `settings.meta_pixel_id` y se inyecta en `app/layout.tsx`; `components/Tracker.tsx` envía un Lead por cada clic a WhatsApp (`/api/track`). La API de conversiones se activa con la variable de entorno `META_CAPI_TOKEN` en Vercel (opcional: `META_TEST_EVENT_CODE`).

## Autonomía de Angela (Mi web)
- Angela cambia sola textos, preguntas frecuentes y secciones visibles: panel `/admin/web` (`components/admin/WebEditor.tsx`) o su Claude (herramientas MCP `ver_mi_web`, `editar_textos_web`, `editar_preguntas_frecuentes`, `ocultar_secciones`, `deshacer_cambio_web`, `publicar_articulo`).
- Cómo funciona: cada elemento con `data-e="seccion.n"` en `content/*.html` es editable; las preguntas van entre `<!--FAQ_START-->` y `<!--FAQ_END-->`. Los cambios viven en `settings.site_content` (JSON `{texts, faq, hidden}`) con historial en `site_content_history`; `lib/content.ts` los aplica al renderizar.
- Si cambias el HTML de la landing, conserva las claves `data-e` existentes (si una desaparece, su texto editado deja de aplicarse). Para un elemento nuevo editable, agrega `data-e` con una clave nueva; el contenido debe ser texto sin etiquetas internas. En los textos editados, `*palabras*` se muestra como cursiva destacada (`em.hl`).
- Guardarraíl en `lib/content-check.ts`: bloquea promesas de ganancias o resultados. El aviso de riesgo del pie no es editable.

## Reglas
- No prometer rentabilidades ni resultados. Mantener el aviso de riesgo en el footer y en los artículos.
- No inventar testimonios, certificaciones ni cifras sobre Angela.
- Correr `npm run build` antes de hacer push: `main` se despliega solo en Vercel.
- Los cambios de base de datos van en `supabase/*.sql` (orden: schema, panel, marketing, grants, negocio, solicitudes, whatsapp, embudo, jifu, autonomia). Este proyecto NO otorga permisos de API automáticamente: toda tabla nueva necesita su `grant` en `supabase/grants.sql`. Deben poder ejecutarse más de una vez (`if not exists`, `drop policy if exists`).
