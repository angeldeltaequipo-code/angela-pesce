# Angela Pesce · sitio web

Landing, blog y panel de administración de Angela Pesce (asesoría en trading e inversión para personas y empresas).

- **Frontend:** Next.js 15 (App Router), desplegado en Vercel
- **Backend:** Supabase (base de datos Postgres, login con Google, almacenamiento de imágenes)
- **Blog:** los artículos se escriben desde `/admin` y se publican en `/blog`
- **Reservas:** los botones "Agendar" abren WhatsApp con un mensaje listo que incluye el enlace de reservas de Google Calendar

```
app/
  page.tsx               landing (HTML en content/, interacciones en public/landing.js)
  blog/                  lista de artículos y página de cada artículo
  admin/                 panel: login con Google, listado y editor
  auth/callback/         vuelta del login de Google
  api/revalidate/        actualiza las páginas públicas al publicar
components/              header, footer, barra del panel, editor
lib/                     configuración, clientes de Supabase, utilidades del blog
supabase/schema.sql      tablas, reglas de seguridad y bucket de imágenes
public/img/              fotos (hero.jpg, about.jpg, g1–g4.jpg)
```

## Puesta en marcha (unos 15 minutos, una sola vez)

### 1. Supabase
1. Crea un proyecto en [supabase.com](https://supabase.com) (el plan gratis alcanza).
2. Ve a **SQL Editor**, pega el contenido de `supabase/schema.sql` y **cambia `angela@gmail.com`** por el correo de Google real de Angela. Luego presiona Run.
3. En **Project Settings → API**, copia el `Project URL` y la clave `anon public`.

### 2. Login con Google
1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials), crea un **ID de cliente OAuth** de tipo "Aplicación web".
   - URI de redirección autorizado: `https://TU-PROYECTO.supabase.co/auth/v1/callback`
2. En Supabase, ve a **Authentication → Providers → Google**, actívalo y pega el Client ID y el Client Secret.
3. En Supabase, ve a **Authentication → URL Configuration**:
   - Site URL: `https://tu-dominio.cl` (o la URL que te dé Vercel)
   - Redirect URLs: agrega `https://tu-dominio.cl/auth/callback` y `http://localhost:3000/auth/callback`

Solo entran al panel los correos que estén en `ADMIN_EMAILS` (en Vercel) **y** en la tabla `admins` (en Supabase). Si alguien más inicia sesión con Google, se le cierra la sesión automáticamente.

### 3. Vercel
1. Entra a [vercel.com/new](https://vercel.com/new) e importa este repositorio de GitHub.
2. Agrega estas variables de entorno (ver `.env.example`):

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clave anon public |
| `NEXT_PUBLIC_WHATSAPP` | número con código de país, sin + (ej. `56912345678`) |
| `NEXT_PUBLIC_CALENDAR_URL` | enlace de la página de reservas de Google Calendar |
| `NEXT_PUBLIC_SITE_URL` | URL final del sitio |
| `ADMIN_EMAILS` | correos de Google con acceso al panel, separados por coma |

3. Presiona Deploy. Desde ahí, cada push a `main` se publica solo.

### 4. Dominio propio
En Vercel, ve a Proyecto → **Settings → Domains**, agrega `angelapesce.cl` y copia los registros DNS que te muestre en NIC Chile (o donde hayas comprado el dominio).

### 5. Agenda de Google Calendar
En Google Calendar, ve a **Crear → Agenda de citas** y configúrala con 45 min, los horarios disponibles y Google Meet. Copia el enlace que te entrega en `NEXT_PUBLIC_CALENDAR_URL`.

Consejo: en WhatsApp Business, ve a Herramientas para la empresa → **Mensaje de bienvenida** y pega ese mismo enlace. Así a quien escriba le llega al tiro.

## Uso diario (Angela)
1. Entra a `tu-dominio.cl/admin` y elige **Continuar con Google**.
2. Toca **+ Nuevo artículo**, escríbelo (la barra tiene negrita, subtítulos, listas e imágenes) y presiona **Publicar**.
3. En segundos el artículo aparece en el blog y en la página de inicio.

## Desarrollo local
```bash
cp .env.example .env.local   # completa los valores
npm install
npm run dev                  # http://localhost:3000
```
