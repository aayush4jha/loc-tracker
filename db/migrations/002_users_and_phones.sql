-- ─────────────────────────────────────────────────────────────
-- 002  Users and verified phone numbers
-- ─────────────────────────────────────────────────────────────

-- NOTE: Supabase Auth owns `auth.users`. We extend it via `public.users`
-- keyed on the same uuid. A trigger on `auth.users` inserts here.

create table if not exists public.users (
  id              uuid primary key references auth.users(id) on delete cascade,
  display_name    text        not null check (char_length(display_name) between 1 and 60),
  avatar_url      text,
  settings        jsonb       not null default '{
    "discoverable_by_phone": true,
    "default_share_scope": "live",
    "default_share_ttl_s": 86400,
    "history_retention_days": 90,
    "battery_opt_in": false,
    "nearby_relay_opt_in": false
  }'::jsonb,
  deleted_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger users_touch_updated_at
  before update on public.users
  for each row execute function set_updated_at();

create index if not exists users_deleted_idx on public.users(deleted_at)
  where deleted_at is null;


-- A user may own multiple numbers (dual-sim, work line). Only one is primary.
create table if not exists public.verified_phone_numbers (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  phone_e164      text not null check (phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  is_primary      boolean not null default false,
  verified_at     timestamptz not null default now(),
  verification_method text not null default 'sms_otp' check (verification_method in ('sms_otp','voice_otp','admin')),
  created_at      timestamptz not null default now()
);

create unique index if not exists verified_phone_numbers_e164_uq
  on public.verified_phone_numbers(phone_e164);

create unique index if not exists verified_phone_numbers_one_primary
  on public.verified_phone_numbers(user_id)
  where is_primary;

create index if not exists verified_phone_numbers_user_idx
  on public.verified_phone_numbers(user_id);


-- OTP challenges — short-lived, used for phone-number verification and login.
create table if not exists public.otp_challenges (
  id              uuid primary key default uuid_generate_v4(),
  phone_e164      text not null,
  purpose         text not null check (purpose in ('verify','login','reauth')),
  code_hash       text not null,              -- bcrypt / argon2 of the 6-digit code
  attempts        int  not null default 0,
  consumed_at     timestamptz,
  expires_at      timestamptz not null,
  created_at      timestamptz not null default now()
);

create index if not exists otp_challenges_phone_idx
  on public.otp_challenges(phone_e164, created_at desc);

create index if not exists otp_challenges_exp_idx
  on public.otp_challenges(expires_at);


-- Mirror new auth users into public.users
create or replace function public.handle_new_auth_user()
returns trigger as $$
declare
  display_name text := coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), 'Member');
begin
  insert into public.users (id, display_name, avatar_url)
  values (new.id, display_name, new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
