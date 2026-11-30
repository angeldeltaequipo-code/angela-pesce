-- ============================================================
-- Angela Pesce · viajes (cuentas y comisiones) y equipo
-- Ejecutar en Supabase → SQL Editor, después de grants.sql
-- ============================================================

-- Cuentas del portal de viajes que Angela entrega o vende
create table if not exists public.travel_accounts (
  id uuid primary key default gen_random_uuid(),
  holder_name text,
  holder_contact text,
  status text not null default 'disponible' check (status in ('disponible','vendida','regalada')),
  price numeric,
  currency text not null default 'USD',
  activated_at date,
  expires_at date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Comisiones recibidas por viajes
create table if not exists public.travel_commissions (
  id uuid primary key default gen_random_uuid(),
  received_at date not null default current_date,
  amount numeric not null,
  currency text not null default 'USD',
  kind text not null default 'dinero' check (kind in ('dinero','puntos')),
  traveler text,
  notes text,
  created_at timestamptz not null default now()
);

-- Integrantes del equipo
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  city text,
  status text not null default 'prospecto' check (status in ('prospecto','en formación','activo','inactivo')),
  joined_at date,
  next_followup date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists travel_accounts_touch on public.travel_accounts;
create trigger travel_accounts_touch before update on public.travel_accounts for each row execute function public.touch_updated_at();
drop trigger if exists team_members_touch on public.team_members;
create trigger team_members_touch before update on public.team_members for each row execute function public.touch_updated_at();

do $$
declare t text;
begin
  foreach t in array array['travel_accounts','travel_commissions','team_members'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Admin todo" on public.%I', t);
    execute format('create policy "Admin todo" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
