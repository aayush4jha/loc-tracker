-- ─────────────────────────────────────────────────────────────
-- 011  Realtime publication (Supabase)
--
-- Clients subscribe only to their own rows or those they have permission for;
-- RLS is evaluated by Supabase Realtime on every change.
-- ─────────────────────────────────────────────────────────────

do $$ begin
  create publication supabase_realtime;
exception when duplicate_object then null; end $$;

alter publication supabase_realtime add table
  public.current_locations,
  public.sharing_requests,
  public.sharing_permissions,
  public.geofence_events,
  public.emergency_events;

-- Delete-tracking via replica identity is useful for revocations.
alter table public.sharing_permissions replica identity full;
alter table public.sharing_requests    replica identity full;
alter table public.current_locations   replica identity full;
alter table public.emergency_events    replica identity full;
alter table public.geofence_events     replica identity full;
