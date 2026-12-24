-- ─────────────────────────────────────────────────────────────
-- 006  Geofences
-- ─────────────────────────────────────────────────────────────

create table if not exists public.geofences (
  id              uuid primary key default uuid_generate_v4(),
  owner_id        uuid not null references public.users(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  shape           geofence_shape not null,
  -- circle fields
  center          geography(Point, 4326),
  radius_m        real check (radius_m is null or radius_m > 0),
  -- polygon field
  area            geography(Polygon, 4326),
  alerts_enabled  boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (
    (shape = 'circle'  and center is not null and radius_m is not null and area is null) or
    (shape = 'polygon' and area is not null and center is null and radius_m is null)
  )
);

create index if not exists geofences_owner_idx on public.geofences(owner_id);
create index if not exists geofences_center_gix on public.geofences using gist (center);
create index if not exists geofences_area_gix   on public.geofences using gist (area);

create trigger geofences_touch_updated_at
  before update on public.geofences
  for each row execute function set_updated_at();


-- Which users does this geofence apply to? (Must have an active share to the owner.)
create table if not exists public.geofence_members (
  geofence_id     uuid not null references public.geofences(id) on delete cascade,
  user_id         uuid not null references public.users(id) on delete cascade,
  primary key (geofence_id, user_id)
);


create table if not exists public.geofence_events (
  id              uuid primary key default uuid_generate_v4(),
  geofence_id     uuid not null references public.geofences(id) on delete cascade,
  user_id         uuid not null references public.users(id) on delete cascade,
  kind            geofence_event_kind not null,
  at              timestamptz not null default now(),
  position        geography(Point, 4326) not null
);

create index if not exists geofence_events_geo_time_idx
  on public.geofence_events(geofence_id, at desc);
create index if not exists geofence_events_user_time_idx
  on public.geofence_events(user_id, at desc);


-- Helper: given a fresh location, emit enter/exit events for the relevant fences.
-- Compares previous availability+position to the new one.
create or replace function public.evaluate_geofences(
  p_user_id       uuid,
  p_position      geography,
  p_captured_at   timestamptz
) returns void
language plpgsql
security definer
as $$
declare
  f record;
  was_inside boolean;
  is_inside boolean;
begin
  for f in
    select g.*
    from public.geofences g
    join public.geofence_members m on m.geofence_id = g.id and m.user_id = p_user_id
    where g.alerts_enabled
  loop
    -- Previous state: based on last recorded event kind for this (fence, user).
    select kind = 'enter'
      into was_inside
    from public.geofence_events
    where geofence_id = f.id and user_id = p_user_id
    order by at desc
    limit 1;

    is_inside := case
      when f.shape = 'circle'  then st_dwithin(f.center, p_position, f.radius_m)
      when f.shape = 'polygon' then st_covers(f.area, p_position)
      else false
    end;

    if was_inside is null and is_inside then
      insert into public.geofence_events(geofence_id, user_id, kind, at, position)
        values (f.id, p_user_id, 'enter', p_captured_at, p_position);
    elsif was_inside is distinct from is_inside then
      insert into public.geofence_events(geofence_id, user_id, kind, at, position)
        values (f.id, p_user_id,
                case when is_inside then 'enter' else 'exit' end,
                p_captured_at, p_position);
    end if;
  end loop;
end;
$$;
