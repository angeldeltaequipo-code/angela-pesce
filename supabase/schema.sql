-- ============================================================
-- Angela Pesce · base de datos del blog
-- Ejecutar una vez en Supabase → SQL Editor
-- ============================================================

-- 1. Quién puede administrar (correos de Google permitidos)
create table if not exists public.admins (
  email text primary key
);
-- CAMBIAR por el correo de Google de Angela (y el tuyo si quieres acceso)
insert into public.admins (email) values ('angela@gmail.com') on conflict do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

alter table public.admins enable row level security;
-- nadie lee/escribe admins desde la web; se gestiona en el panel de Supabase

-- 2. Artículos
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text,
  content text not null default '',
  cover_url text,
  category text,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_published_idx on public.posts (published, published_at desc);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts for each row execute function public.touch_updated_at();

alter table public.posts enable row level security;

drop policy if exists "Público ve publicados" on public.posts;
create policy "Público ve publicados" on public.posts for select using (published = true);

drop policy if exists "Admin ve todo" on public.posts;
create policy "Admin ve todo" on public.posts for select to authenticated using (public.is_admin());

drop policy if exists "Admin crea" on public.posts;
create policy "Admin crea" on public.posts for insert to authenticated with check (public.is_admin());

drop policy if exists "Admin edita" on public.posts;
create policy "Admin edita" on public.posts for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin borra" on public.posts;
create policy "Admin borra" on public.posts for delete to authenticated using (public.is_admin());

-- 3. Imágenes del blog (bucket público de lectura, escritura solo admin)
insert into storage.buckets (id, name, public) values ('blog', 'blog', true) on conflict (id) do nothing;

drop policy if exists "Admin sube imágenes" on storage.objects;
create policy "Admin sube imágenes" on storage.objects for insert to authenticated
  with check (bucket_id = 'blog' and public.is_admin());

drop policy if exists "Admin borra imágenes" on storage.objects;
create policy "Admin borra imágenes" on storage.objects for delete to authenticated
  using (bucket_id = 'blog' and public.is_admin());

-- 4. Artículo de bienvenida (borrador, para que el panel no parta vacío)
insert into public.posts (slug, title, excerpt, category, content, published)
values (
  'como-empezar-a-invertir',
  'Cómo empezar a invertir si nunca lo has hecho',
  'Los tres pasos que recomiendo antes de poner tu primer peso en el mercado.',
  'Primeros pasos',
  E'Invertir no parte en el mercado: parte en tu orden personal.\n\n## 1. Ordena tus finanzas\n\nAntes de invertir, ten claro cuánto ganas, cuánto gastas y arma un fondo de emergencia.\n\n## 2. Aprende con una cuenta de práctica\n\nLas cuentas demo te permiten equivocarte sin perder dinero.\n\n## 3. Define cuánto estás dispuesta a arriesgar\n\nUna regla común es no arriesgar más del 1% de tu capital por operación.\n\n> Primero protege tu capital. Las ganancias vienen después.',
  false
) on conflict (slug) do nothing;
