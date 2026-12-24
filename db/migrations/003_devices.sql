-- ─────────────────────────────────────────────────────────────
-- 003  Devices
-- ─────────────────────────────────────────────────────────────

create table if not exists public.devices (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  platform        text not null check (platform in ('ios','android','web')),
  model           text,                                -- e.g. "iPhone 15 Pro"
  os_version      text,
  app_version     text,
  push_token      text,                                -- FCM / APNs token
  public_key      text,                                -- ed25519 pubkey for Nearby Relay envelope signing
  last_seen_at    timestamptz not null default now(),
  revoked_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create unique index if not exists devices_user_token_uq
  on public.devices(user_id, push_token)
  where push_token is not null and revoked_at is null;

create index if not exists devices_user_idx on public.devices(user_id) where revoked_at is null;
create index if not exists devices_push_idx on public.devices(push_token) where push_token is not null;

create trigger devices_touch_updated_at
  before update on public.devices
  for each row execute function set_updated_at();
