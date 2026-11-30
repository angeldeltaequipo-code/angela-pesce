-- ============================================================
-- Permisos de API (este proyecto no los otorga automáticamente).
-- RLS sigue decidiendo qué filas puede ver o cambiar cada quien.
-- Ejecutar después de schema.sql, panel.sql y marketing.sql.
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select on public.posts to anon;
grant insert on public.track_events to anon;
grant select, insert, update, delete on public.posts, public.clients, public.meetings, public.settings, public.api_tokens, public.track_events to authenticated;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.travel_accounts, public.travel_commissions, public.team_members to authenticated;
