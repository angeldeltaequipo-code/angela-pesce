-- ============================================================
-- Autonomía de Angela: edita textos, preguntas frecuentes y secciones de su web,
-- y publica artículos, desde el panel (Mi web) o desde su Claude (MCP).
-- Ejecutar después de solicitudes.sql
-- ============================================================

-- Historial de versiones del contenido (para deshacer)
create table if not exists public.site_content_history (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  content text not null,
  source text not null default 'panel' check (source in ('panel','claude')),
  note text
);
alter table public.site_content_history enable row level security;
drop policy if exists "Admin todo" on public.site_content_history;
create policy "Admin todo" on public.site_content_history for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, delete on public.site_content_history to authenticated;

-- El contenido editable es público (se muestra en la web)
create or replace function public.public_settings() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'meta_pixel_id', (select value from settings where key = 'meta_pixel_id'),
    'site_content', (select value from settings where key = 'site_content'));
$$;
grant execute on function public.public_settings() to anon, authenticated;

create or replace function public.mcp_get_site_content(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return json_build_object(
    'content', (select value from settings where key = 'site_content'),
    'versiones', (select coalesce(json_agg(json_build_object('cuando', to_char(created_at at time zone 'America/Santiago','DD-MM HH24:MI'), 'origen', source, 'nota', note) order by created_at desc), '[]')
                  from (select * from site_content_history order by created_at desc limit 5) h));
end $$;

create or replace function public.mcp_set_site_content(p_token text, p_content text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  perform p_content::jsonb;  -- debe ser JSON válido
  insert into site_content_history (content, source, note) values (p_content, 'claude', left(p_note, 200));
  insert into settings (key, value) values ('site_content', p_content)
    on conflict (key) do update set value = excluded.value;
end $$;

-- Deshacer: vuelve a la versión anterior (o al texto original si no hay más)
create or replace function public.mcp_undo_site_content(p_token text) returns text
language plpgsql security definer set search_path = public as $$
declare prev text;
begin
  perform public.mcp_auth(p_token);
  delete from site_content_history where id = (select id from site_content_history order by created_at desc limit 1);
  select content into prev from site_content_history order by created_at desc limit 1;
  if prev is null then
    delete from settings where key = 'site_content';
    return 'original';
  end if;
  update settings set value = prev where key = 'site_content';
  return 'anterior';
end $$;

create or replace function public.mcp_publish_post(p_token text, p_id uuid, p_publish boolean) returns json
language plpgsql security definer set search_path = public as $$
declare r posts;
begin
  perform public.mcp_auth(p_token);
  update posts set published = p_publish,
    published_at = case when p_publish then coalesce(published_at, now()) else published_at end
   where id = p_id returning * into r;
  if r.id is null then raise exception 'No encontré ese artículo. Usa listar_articulos para ver los id.'; end if;
  return json_build_object('id', r.id, 'slug', r.slug, 'title', r.title, 'publicado', r.published);
end $$;

grant execute on function public.mcp_get_site_content(text) to anon;
grant execute on function public.mcp_set_site_content(text, text, text) to anon;
grant execute on function public.mcp_undo_site_content(text) to anon;
grant execute on function public.mcp_publish_post(text, uuid, boolean) to anon;
