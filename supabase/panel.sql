-- ============================================================
-- Angela Pesce · panel de gestión (clientes, citas, ajustes, MCP)
-- Ejecutar en Supabase → SQL Editor, después de schema.sql
-- Se puede ejecutar más de una vez.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

-- 1. Clientes y prospectos
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text,
  email text,
  phone text,
  source text,
  status text not null default 'nuevo' check (status in ('nuevo','en conversación','cliente','cerrado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Seguimiento de reuniones (una fila por evento del calendario que se marcó)
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  event_uid text not null unique,
  title text,
  starts_at timestamptz,
  attendee text,
  status text not null default 'pendiente' check (status in ('pendiente','realizada','no asistió','reagendada')),
  notes text,
  client_id uuid references public.clients(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 3. Ajustes (ej. enlace iCal privado de Google Calendar)
create table if not exists public.settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

-- 4. Tokens para conectar Claude (se guarda solo el hash)
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Claude',
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

drop trigger if exists clients_touch on public.clients;
create trigger clients_touch before update on public.clients for each row execute function public.touch_updated_at();
drop trigger if exists meetings_touch on public.meetings;
create trigger meetings_touch before update on public.meetings for each row execute function public.touch_updated_at();

-- RLS: todo solo para la administradora
do $$
declare t text;
begin
  foreach t in array array['clients','meetings','settings','api_tokens'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Admin todo" on public.%I', t);
    execute format('create policy "Admin todo" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- ============================================================
-- Funciones para el conector MCP de Claude.
-- Cada una recibe el token y verifica su hash antes de hacer algo.
-- ============================================================

create or replace function public.mcp_auth(p_token text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_token is null or length(p_token) < 20 then raise exception 'token inválido'; end if;
  update public.api_tokens set last_used_at = now()
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then raise exception 'token inválido'; end if;
end $$;

create or replace function public.mcp_summary(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return json_build_object(
    'clientes_por_estado', (select coalesce(json_object_agg(status, n), '{}') from (select status, count(*) n from clients group by status) s),
    'meets_por_estado', (select coalesce(json_object_agg(status, n), '{}') from (select status, count(*) n from meetings group by status) s),
    'meets_realizados_este_mes', (select count(*) from meetings where status = 'realizada' and starts_at >= date_trunc('month', now())),
    'articulos_publicados', (select count(*) from posts where published),
    'borradores', (select count(*) from posts where not published)
  );
end $$;

create or replace function public.mcp_get_setting(p_token text, p_key text) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select value from settings where key = p_key);
end $$;

create or replace function public.mcp_list_clients(p_token text, p_status text default null, p_search text default null) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select coalesce(json_agg(c order by c.updated_at desc), '[]') from (
    select id, name, company, email, phone, source, status, notes, updated_at from clients
     where (p_status is null or status = p_status)
       and (p_search is null or name ilike '%'||p_search||'%' or company ilike '%'||p_search||'%' or email ilike '%'||p_search||'%')
     limit 200) c);
end $$;

create or replace function public.mcp_upsert_client(p_token text, p_id uuid default null, p_name text default null, p_company text default null,
  p_email text default null, p_phone text default null, p_status text default null, p_notes text default null, p_source text default null) returns json
language plpgsql security definer set search_path = public as $$
declare r clients;
begin
  perform public.mcp_auth(p_token);
  if p_id is null then
    if p_name is null then raise exception 'el nombre es obligatorio'; end if;
    insert into clients (name, company, email, phone, status, notes, source)
    values (p_name, p_company, p_email, p_phone, coalesce(p_status, 'nuevo'), p_notes, coalesce(p_source, 'Claude'))
    returning * into r;
  else
    update clients set
      name = coalesce(p_name, name), company = coalesce(p_company, company), email = coalesce(p_email, email),
      phone = coalesce(p_phone, phone), status = coalesce(p_status, status), notes = coalesce(p_notes, notes),
      source = coalesce(p_source, source)
    where id = p_id returning * into r;
    if r.id is null then raise exception 'cliente no encontrado'; end if;
  end if;
  return row_to_json(r);
end $$;

create or replace function public.mcp_list_meetings(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select coalesce(json_agg(m order by m.starts_at desc), '[]') from (
    select event_uid, title, starts_at, attendee, status, notes from meetings limit 300) m);
end $$;

create or replace function public.mcp_set_meeting(p_token text, p_event_uid text, p_status text, p_title text default null,
  p_starts_at timestamptz default null, p_attendee text default null, p_notes text default null) returns json
language plpgsql security definer set search_path = public as $$
declare r meetings;
begin
  perform public.mcp_auth(p_token);
  insert into meetings (event_uid, title, starts_at, attendee, status, notes)
  values (p_event_uid, p_title, p_starts_at, p_attendee, p_status, p_notes)
  on conflict (event_uid) do update set
    status = excluded.status,
    title = coalesce(excluded.title, meetings.title),
    starts_at = coalesce(excluded.starts_at, meetings.starts_at),
    attendee = coalesce(excluded.attendee, meetings.attendee),
    notes = coalesce(excluded.notes, meetings.notes)
  returning * into r;
  return row_to_json(r);
end $$;

create or replace function public.mcp_list_posts(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select coalesce(json_agg(p order by p.updated_at desc), '[]') from (
    select id, slug, title, excerpt, category, published, published_at, updated_at from posts limit 100) p);
end $$;

create or replace function public.mcp_create_post_draft(p_token text, p_title text, p_content text, p_excerpt text default null, p_category text default null) returns json
language plpgsql security definer set search_path = public as $$
declare r posts; s text;
begin
  perform public.mcp_auth(p_token);
  s := trim(both '-' from regexp_replace(lower(translate(p_title, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')), '[^a-z0-9]+', '-', 'g'));
  s := left(s, 70) || '-' || substr(md5(random()::text), 1, 4);
  insert into posts (slug, title, content, excerpt, category, published)
  values (s, p_title, p_content, p_excerpt, coalesce(p_category, 'Trading'), false) returning * into r;
  return json_build_object('id', r.id, 'slug', r.slug, 'title', r.title, 'estado', 'borrador');
end $$;

-- Solo estas funciones quedan expuestas sin sesión; todas exigen token
revoke all on function public.mcp_auth(text) from public, anon, authenticated;
grant execute on function public.mcp_summary(text) to anon;
grant execute on function public.mcp_get_setting(text, text) to anon;
grant execute on function public.mcp_list_clients(text, text, text) to anon;
grant execute on function public.mcp_upsert_client(text, uuid, text, text, text, text, text, text, text) to anon;
grant execute on function public.mcp_list_meetings(text) to anon;
grant execute on function public.mcp_set_meeting(text, text, text, text, timestamptz, text, text) to anon;
grant execute on function public.mcp_list_posts(text) to anon;
grant execute on function public.mcp_create_post_draft(text, text, text, text, text) to anon;
