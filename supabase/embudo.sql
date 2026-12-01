-- ============================================================
-- Angela Pesce · embudo automático de WhatsApp (audios + paso a Angela)
-- Ejecutar en Supabase → SQL Editor, después de whatsapp.sql
-- ============================================================

-- Estado del bot por contacto
alter table public.wa_contacts add column if not exists bot_state text;          -- null (nuevo), menu, ruta, humano
alter table public.wa_contacts add column if not exists bot_paused boolean not null default false;
alter table public.wa_contacts add column if not exists path text;               -- asesoria, empresa, viajes, equipo
alter table public.wa_contacts add column if not exists followup_sent_at timestamptz;
alter table public.wa_contacts add column if not exists handoff_at timestamptz;

alter table public.wa_messages add column if not exists media_url text;
alter table public.wa_messages drop constraint if exists wa_messages_via_check;
alter table public.wa_messages add constraint wa_messages_via_check check (via in ('api','app','panel','bot'));

-- Audios del embudo (lectura pública para que WhatsApp los descargue; solo la admin sube)
insert into storage.buckets (id, name, public) values ('audios', 'audios', true) on conflict (id) do nothing;
drop policy if exists "Admin sube audios" on storage.objects;
create policy "Admin sube audios" on storage.objects for insert to authenticated with check (bucket_id = 'audios' and public.is_admin());
drop policy if exists "Admin borra audios" on storage.objects;
create policy "Admin borra audios" on storage.objects for delete to authenticated using (bucket_id = 'audios' and public.is_admin());

-- Guardado de mensajes: ahora acepta el adjunto (audio) y el origen "bot"
create or replace function public.wa_ingest(p_secret text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0; cid uuid; wid text; dir text;
begin
  if p_secret is null or length(p_secret) < 20 or p_secret is distinct from (select value from settings where key = 'wa_webhook_secret') then
    raise exception 'forbidden';
  end if;
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    if r->>'kind' = 'msg' then
      wid := regexp_replace(r->>'wa_id', '\D', '', 'g');
      dir := r->>'direction';
      insert into wa_contacts (wa_id, name, last_message_at, last_inbound_at, last_preview, unread)
      values (wid, nullif(r->>'name',''), (r->>'ts')::timestamptz, case when dir = 'in' then (r->>'ts')::timestamptz end, left(r->>'body', 140), case when dir = 'in' then 1 else 0 end)
      on conflict (wa_id) do update set
        name = coalesce(excluded.name, wa_contacts.name),
        last_message_at = greatest(wa_contacts.last_message_at, excluded.last_message_at),
        last_inbound_at = coalesce(greatest(wa_contacts.last_inbound_at, excluded.last_inbound_at), wa_contacts.last_inbound_at),
        last_preview = excluded.last_preview,
        unread = case when dir = 'in' then wa_contacts.unread + 1 when coalesce(r->>'via','') = 'bot' then wa_contacts.unread else 0 end;
      insert into wa_messages (wa_message_id, wa_id, direction, via, type, body, media_url, created_at)
      values (r->>'id', wid, dir, coalesce(r->>'via','api'), r->>'type', r->>'body', r->>'media_url', (r->>'ts')::timestamptz)
      on conflict (wa_message_id) do nothing;
      -- Si Angela escribe desde su teléfono, ella toma la conversación y el bot se detiene
      if dir = 'out' and r->>'via' = 'app' then
        update wa_contacts set bot_state = 'humano', handoff_at = coalesce(handoff_at, now()) where wa_id = wid;
      end if;
      if dir = 'in' and (select client_id from wa_contacts where wa_id = wid) is null then
        select id into cid from clients where regexp_replace(coalesce(phone,''), '\D', '', 'g') = wid limit 1;
        if cid is null then
          insert into clients (name, phone, source, status, notes)
          values (coalesce(nullif(r->>'name',''), '+' || wid), '+' || wid, 'WhatsApp', 'nuevo', 'Llegó por WhatsApp')
          returning id into cid;
        end if;
        update wa_contacts set client_id = cid where wa_id = wid;
      end if;
      n := n + 1;
    elsif r->>'kind' = 'status' then
      update wa_messages set status = r->>'status' where wa_message_id = r->>'id';
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Lo que el bot necesita para decidir (solo con el secreto del webhook)
create or replace function public.wa_bot_context(p_secret text, p_wa_id text) returns json
language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or length(p_secret) < 20 or p_secret is distinct from (select value from settings where key = 'wa_webhook_secret') then
    raise exception 'forbidden';
  end if;
  return json_build_object(
    'funnel', (select value from settings where key = 'wa_funnel'),
    'api_key', (select value from settings where key = 'wa_api_key'),
    'contact', (select row_to_json(w) from wa_contacts w where wa_id = regexp_replace(p_wa_id, '\D', '', 'g')));
end $$;

create or replace function public.wa_bot_update(p_secret text, p_wa_id text, p_state text, p_path text default null, p_followup boolean default false, p_handoff boolean default false) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or length(p_secret) < 20 or p_secret is distinct from (select value from settings where key = 'wa_webhook_secret') then
    raise exception 'forbidden';
  end if;
  update wa_contacts set
    bot_state = coalesce(p_state, bot_state),
    path = coalesce(p_path, path),
    followup_sent_at = case when p_followup then now() else followup_sent_at end,
    handoff_at = case when p_handoff then now() else handoff_at end
  where wa_id = regexp_replace(p_wa_id, '\D', '', 'g');
end $$;

-- Contactos a los que corresponde enviar el seguimiento (dentro de la ventana de 24 h de WhatsApp)
create or replace function public.wa_followup_due(p_secret text, p_hours int) returns json
language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or length(p_secret) < 20 or p_secret is distinct from (select value from settings where key = 'wa_webhook_secret') then
    raise exception 'forbidden';
  end if;
  return (select coalesce(json_agg(w.wa_id), '[]') from wa_contacts w
    where w.bot_state = 'ruta' and not w.bot_paused and w.followup_sent_at is null
      and w.last_inbound_at < now() - make_interval(hours => greatest(1, least(p_hours, 22)))
      and w.last_inbound_at > now() - interval '23 hours');
end $$;

grant execute on function public.wa_bot_context(text, text) to anon;
grant execute on function public.wa_bot_update(text, text, text, text, boolean, boolean) to anon;
grant execute on function public.wa_followup_due(text, int) to anon;

-- Revisión automática cada hora para enviar los seguimientos
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.unschedule('wa-followups') where exists (select 1 from cron.job where jobname = 'wa-followups');
select cron.schedule('wa-followups', '7 * * * *', $cron$
  select net.http_post(
    url := 'https://www.angelapesce.com/api/whatsapp/cron/' || s.value,
    body := '{}'::jsonb,
    headers := '{"content-type":"application/json"}'::jsonb)
  from public.settings s where s.key = 'wa_webhook_secret' and s.value is not null;
$cron$);
