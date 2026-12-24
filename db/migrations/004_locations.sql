-- ─────────────────────────────────────────────────────────────
-- 004  Location data: history (partitioned) + current snapshot
-- ─────────────────────────────────────────────────────────────

-- Monthly-partitioned history table. Append-only, ~billions of rows at scale.
create table if not exists public.location_records (
  id              uuid        not null default uuid_generate_v4(),
  user_id         uuid        not null references public.users(id) on delete cascade,
  device_id       uuid        references public.devices(id) on delete set null,
  relay_device_id uuid        references public.devices(id) on delete set null,
  position        geography(Point, 4326) not null,
  accuracy_m      real,
  altitude_m      real,
  speed_mps       real,
  heading_deg     real check (heading_deg is null or (heading_deg >= 0 and heading_deg < 360)),
  battery_pct     smallint check (battery_pct is null or (battery_pct between 0 and 100)),
  is_mocked       boolean     not null default false,
  source          location_source not null default 'device',
  captured_at     timestamptz not null,
  received_at     timestamptz not null default now(),
  primary key (user_id, captured_at, id)
) partition by range (captured_at);

-- Idempotency: a given device can't post two fixes for the exact same instant.
create unique index if not exists location_records_idem
  on public.location_records(user_id, captured_at, device_id);

-- Spatial + temporal access patterns.
create index if not exists location_records_user_time
  on public.location_records(user_id, captured_at desc);

create index if not exists location_records_gix
  on public.location_records using gist (position);

-- Bootstrap: create partitions for the current and next three months.
-- A nightly job (see 011_realtime.sql notes) rolls new partitions forward.
do $$
declare
  m date := date_trunc('month', now())::date;
  i int;
  next_m date;
  part_name text;
begin
  for i in 0..3 loop
    next_m := (m + (i * interval '1 month'))::date;
    part_name := format('location_records_y%sm%s',
                        to_char(next_m, 'YYYY'),
                        to_char(next_m, 'MM'));
    execute format(
      'create table if not exists public.%I partition of public.location_records
         for values from (%L) to (%L);',
      part_name,
      next_m,
      (next_m + interval '1 month')::date
    );
  end loop;
end $$;


-- One row per user — latest known position, upserted on every write.
create table if not exists public.current_locations (
  user_id         uuid primary key references public.users(id) on delete cascade,
  position        geography(Point, 4326),
  accuracy_m      real,
  speed_mps       real,
  heading_deg     real,
  battery_pct     smallint,
  availability    location_availability not null default 'unknown',
  captured_at     timestamptz,
  updated_at      timestamptz not null default now()
);

create index if not exists current_locations_gix
  on public.current_locations using gist (position);

create trigger current_locations_touch_updated_at
  before update on public.current_locations
  for each row execute function set_updated_at();


-- Helper: upsert a fix into both tables in one call.
create or replace function public.ingest_location(
  p_user_id       uuid,
  p_device_id     uuid,
  p_lat           double precision,
  p_lng           double precision,
  p_accuracy_m    real,
  p_speed_mps     real,
  p_heading_deg   real,
  p_altitude_m    real,
  p_battery_pct   smallint,
  p_is_mocked     boolean,
  p_source        location_source,
  p_captured_at   timestamptz
) returns void
language plpgsql
security definer
as $$
declare
  pt geography(Point, 4326) := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
begin
  -- 1. Append to partitioned history.
  insert into public.location_records (
    user_id, device_id, position, accuracy_m, altitude_m, speed_mps,
    heading_deg, battery_pct, is_mocked, source, captured_at
  ) values (
    p_user_id, p_device_id, pt, p_accuracy_m, p_altitude_m, p_speed_mps,
    p_heading_deg, p_battery_pct, p_is_mocked, p_source, p_captured_at
  )
  on conflict (user_id, captured_at, device_id) do nothing;

  -- 2. Upsert current snapshot — but only if this fix is newer.
  insert into public.current_locations (
    user_id, position, accuracy_m, speed_mps, heading_deg, battery_pct,
    availability, captured_at
  ) values (
    p_user_id, pt, p_accuracy_m, p_speed_mps, p_heading_deg, p_battery_pct,
    case when p_source = 'buffered' then 'buffering'::location_availability
         else 'live'::location_availability end,
    p_captured_at
  )
  on conflict (user_id) do update set
    position     = excluded.position,
    accuracy_m   = excluded.accuracy_m,
    speed_mps    = excluded.speed_mps,
    heading_deg  = excluded.heading_deg,
    battery_pct  = excluded.battery_pct,
    availability = excluded.availability,
    captured_at  = excluded.captured_at,
    updated_at   = now()
  where current_locations.captured_at is null
     or current_locations.captured_at < excluded.captured_at;

  -- 3. Emit a NOTIFY for real-time fan-out.
  perform pg_notify(
    'loc_update',
    json_build_object(
      'user_id', p_user_id,
      'lat', p_lat,
      'lng', p_lng,
      'accuracy_m', p_accuracy_m,
      'speed_mps', p_speed_mps,
      'heading_deg', p_heading_deg,
      'captured_at', p_captured_at
    )::text
  );
end;
$$;
