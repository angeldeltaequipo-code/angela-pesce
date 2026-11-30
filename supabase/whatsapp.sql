-- ============================================================
-- Angela Pesce · WhatsApp (360dialog, coexistencia con la app)
-- Ejecutar en Supabase → SQL Editor, después de solicitudes.sql
-- ============================================================
create table if not exists public.wa_contacts (
  wa_id text primary key,                 -- número en formato internacional sin + (ej. 56912345678)
  name text,
  client_id uuid references public.clients(id) on delete set null,
  last_message_at timestamptz,
  last_inbound_at timestamptz,
  last_preview text,
  unread int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.wa_messages (
  id uuid primary key default gen_random_uuid(),
  wa_message_id text unique,
  wa_id text not null references public.wa_contacts(wa_id) on delete cascade,
  direction text not null check (direction in ('in','out')),
  via text not null default 'api' check (via in ('api','app','panel')),
  type text,
  body text,
  status text,
  created_at timestamptz not null default now()
);
create index if not exists wa_messages_contact_idx on public.wa_messages (wa_id, created_at);
create index if not exists wa_contacts_last_idx on public.wa_contacts (last_message_at desc);

do $$
declare t text;
begin
  foreach t in array array['wa_contacts','wa_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Admin todo" on public.%I', t);
    execute format('create policy "Admin todo" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Entrada del webhook: el servidor normaliza el aviso de WhatsApp en filas y las guarda aquí.
-- Solo funciona con el secreto que el panel generó al conectar.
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
        unread = case when dir = 'in' then wa_contacts.unread + 1 else 0 end;
      insert into wa_messages (wa_message_id, wa_id, direction, via, type, body, created_at)
      values (r->>'id', wid, dir, coalesce(r->>'via','api'), r->>'type', r->>'body', (r->>'ts')::timestamptz)
      on conflict (wa_message_id) do nothing;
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
grant execute on function public.wa_ingest(text, jsonb) to anon;

-- El conector de Claude solo puede leer el enlace del calendario (nunca la clave de WhatsApp)
create or replace function public.mcp_get_setting(p_token text, p_key text) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  if p_key not in ('ics_url', '__ping__') then return null; end if;
  return (select value from settings where key = p_key);
end $$;

create or replace function public.mcp_wa_recent(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  perform public.mcp_auth(p_token);
  return (select coalesce(json_agg(c order by c.last_message_at desc nulls last), '[]') from (
    select w.wa_id, w.name, w.unread, w.last_message_at, w.last_preview, cl.status as estado_cliente
      from wa_contacts w left join clients cl on cl.id = w.client_id
     order by w.last_message_at desc nulls last limit 40) c);
end $$;
grant execute on function public.mcp_wa_recent(text) to anon;
