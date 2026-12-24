-- ─────────────────────────────────────────────────────────────
-- 012  Convenience views that return coordinates as columns
--      so API code doesn't need to parse PostGIS binary output.
-- ─────────────────────────────────────────────────────────────

create or replace view public.v_current_locations_xy as
select
  cl.user_id,
  u.display_name,
  u.avatar_url,
  cl.availability,
  cl.accuracy_m,
  cl.speed_mps,
  cl.heading_deg,
  cl.battery_pct,
  cl.captured_at,
  cl.updated_at,
  st_y(cl.position::geometry) as lat,
  st_x(cl.position::geometry) as lng
from public.current_locations cl
join public.users u on u.id = cl.user_id
where u.deleted_at is null;

-- Same RLS guarantees as current_locations: the view uses the invoker's
-- credentials, so a viewer still has to satisfy the underlying table's policies.
alter view public.v_current_locations_xy set (security_invoker = true);

create or replace view public.v_location_records_xy as
select
  lr.id,
  lr.user_id,
  lr.device_id,
  lr.source,
  lr.accuracy_m,
  lr.speed_mps,
  lr.heading_deg,
  lr.battery_pct,
  lr.altitude_m,
  lr.is_mocked,
  lr.captured_at,
  lr.received_at,
  st_y(lr.position::geometry) as lat,
  st_x(lr.position::geometry) as lng
from public.location_records lr;

alter view public.v_location_records_xy set (security_invoker = true);
