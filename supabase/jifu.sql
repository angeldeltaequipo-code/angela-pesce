-- Comunidad JIFU: tipo (miembro que usa los beneficios / socio que comparte JIFU) e interés principal
alter table public.team_members add column if not exists kind text not null default 'miembro';
alter table public.team_members add column if not exists pillar text;
alter table public.team_members drop constraint if exists team_members_kind_check;
alter table public.team_members add constraint team_members_kind_check check (kind in ('miembro','socio'));
alter table public.team_members drop constraint if exists team_members_pillar_check;
alter table public.team_members add constraint team_members_pillar_check check (pillar is null or pillar in ('viajes','salud','educación','comunidad'));
