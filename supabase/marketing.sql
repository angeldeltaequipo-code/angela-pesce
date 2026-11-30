-- ============================================================
-- Angela Pesce · marketing (Pixel de Meta y conversiones)
-- Ejecutar en Supabase → SQL Editor, después de panel.sql
-- ============================================================

create table if not exists public.track_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event text not null check (event in ('Lead','Contact','Purchase')),
  event_id text,
  button text,
  page text,
  source text,           -- facebook, instagram, google, directo, otro
  from_meta boolean not null default false,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  value numeric,
  currency text,
  client_id uuid references public.clients(id) on delete set null,
  sent_to_meta boolean not null default false
);
create index if not exists track_events_created_idx on public.track_events (created_at desc);

alter table public.track_events enable row level security;

-- La web (visitantes anónimos) solo puede registrar leads y contactos
drop policy if exists "Web registra leads" on public.track_events;
create policy "Web registra leads" on public.track_events for insert to anon, authenticated
  with check (event in ('Lead','Contact') and value is null and client_id is null);

-- La administradora ve y gestiona todo (incluye registrar ventas)
drop policy if exists "Admin todo" on public.track_events;
create policy "Admin todo" on public.track_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Ajustes públicos que la web necesita (solo el ID del Pixel, que es público)
create or replace function public.public_settings() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('meta_pixel_id', (select value from settings where key = 'meta_pixel_id'));
$$;
grant execute on function public.public_settings() to anon, authenticated;
