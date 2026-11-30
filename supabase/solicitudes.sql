-- ============================================================
-- Angela Pesce · solicitudes de cambios y mejoras para el sitio
-- Ejecutar en Supabase → SQL Editor, después de negocio.sql
-- ============================================================
create table if not exists public.change_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  title text not null,
  description text not null,
  area text,
  priority text not null default 'normal' check (priority in ('baja','normal','alta')),
  status text not null default 'nueva' check (status in ('nueva','en revisión','en progreso','hecha','descartada')),
  response text,
  source text not null default 'panel'
);
drop trigger if exists change_requests_touch on public.change_requests;
create trigger change_requests_touch before update on public.change_requests for each row execute function public.touch_updated_at();

alter table public.change_requests enable row level security;
drop policy if exists "Admin todo" on public.change_requests;
create policy "Admin todo" on public.change_requests for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.change_requests to authenticated;

-- Para el conector de Claude (valida el token)
create or replace function public.mcp_create_request(p_token text, p_title text, p_description text, p_area text default null, p_priority text default 'normal') returns json
language plpgsql security definer set search_path = public as $$
declare r change_requests;
begin
  perform public.mcp_auth(p_token);
  insert into change_requests (title, description, area, priority, source)
  values (p_title, p_description, p_area, coalesce(p_priority, 'normal'), 'claude') returning * into r;
  return row_to_json(r);
end $$;

create or replace function public.mcp_list_requests(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select coalesce(json_agg(c order by c.created_at desc), '[]') from (
    select id, created_at, title, description, area, priority, status, response from change_requests limit 100) c);
end $$;

grant execute on function public.mcp_create_request(text, text, text, text, text) to anon;
grant execute on function public.mcp_list_requests(text) to anon;

-- Viajes y equipo para el conector de Claude
create or replace function public.mcp_list_travel(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return json_build_object(
    'cuentas', (select coalesce(json_agg(a order by a.expires_at nulls last), '[]') from (
      select holder_name, holder_contact, status, price, currency, activated_at, expires_at, notes from travel_accounts) a),
    'comisiones', (select coalesce(json_agg(c order by c.received_at desc), '[]') from (
      select received_at, amount, currency, kind, traveler, notes from travel_commissions limit 200) c));
end $$;

create or replace function public.mcp_list_team(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select coalesce(json_agg(m order by m.next_followup nulls last), '[]') from (
    select id, name, phone, email, city, status, joined_at, next_followup, notes from team_members) m);
end $$;

create or replace function public.mcp_upsert_team(p_token text, p_id uuid default null, p_name text default null, p_phone text default null,
  p_email text default null, p_city text default null, p_status text default null, p_next_followup date default null, p_notes text default null) returns json
language plpgsql security definer set search_path = public as $$
declare r team_members;
begin
  perform public.mcp_auth(p_token);
  if p_id is null then
    if p_name is null then raise exception 'el nombre es obligatorio'; end if;
    insert into team_members (name, phone, email, city, status, next_followup, notes)
    values (p_name, p_phone, p_email, p_city, coalesce(p_status, 'prospecto'), p_next_followup, p_notes) returning * into r;
  else
    update team_members set name = coalesce(p_name, name), phone = coalesce(p_phone, phone), email = coalesce(p_email, email),
      city = coalesce(p_city, city), status = coalesce(p_status, status), next_followup = coalesce(p_next_followup, next_followup),
      notes = coalesce(p_notes, notes) where id = p_id returning * into r;
    if r.id is null then raise exception 'persona no encontrada'; end if;
  end if;
  return row_to_json(r);
end $$;

grant execute on function public.mcp_list_travel(text) to anon;
grant execute on function public.mcp_list_team(text) to anon;
grant execute on function public.mcp_upsert_team(text, uuid, text, text, text, text, text, date, text) to anon;
