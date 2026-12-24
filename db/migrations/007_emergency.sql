-- ─────────────────────────────────────────────────────────────
-- 007  Emergency SOS
-- ─────────────────────────────────────────────────────────────

create table if not exists public.emergency_events (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  device_id       uuid references public.devices(id) on delete set null,
  position        geography(Point, 4326),
  accuracy_m      real,
  message         text check (message is null or char_length(message) <= 500),
  quiet_mode      boolean not null default false,
  status          sos_status not null default 'open',
  acknowledged_by uuid references public.users(id),
  acknowledged_at timestamptz,
  resolved_by     uuid references public.users(id),
  resolved_at     timestamptz,
  resolved_notes  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists emergency_events_user_time_idx
  on public.emergency_events(user_id, created_at desc);
create index if not exists emergency_events_open_idx
  on public.emergency_events(status, created_at)
  where status = 'open';

create trigger emergency_events_touch_updated_at
  before update on public.emergency_events
  for each row execute function set_updated_at();


-- Per-event fan-out log: who got pinged, through what channel, delivery outcome.
create table if not exists public.emergency_notifications (
  id              uuid primary key default uuid_generate_v4(),
  event_id        uuid not null references public.emergency_events(id) on delete cascade,
  contact_id      uuid references public.trusted_contacts(id) on delete set null,
  channel         text not null check (channel in ('push','sms','email','call')),
  sent_at         timestamptz,
  delivered_at    timestamptz,
  acknowledged_at timestamptz,
  error           text
);

create index if not exists emergency_notifications_event_idx
  on public.emergency_notifications(event_id);
