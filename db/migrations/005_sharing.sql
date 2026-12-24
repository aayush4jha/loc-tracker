-- ─────────────────────────────────────────────────────────────
-- 005  Sharing: requests, permissions, trusted contacts
-- ─────────────────────────────────────────────────────────────

-- A pending ask: "can I see your location?"
create table if not exists public.sharing_requests (
  id              uuid primary key default uuid_generate_v4(),
  requester_id    uuid not null references public.users(id) on delete cascade, -- grantee-to-be
  grantor_id      uuid not null references public.users(id) on delete cascade, -- whose location
  scope           sharing_scope not null default 'live',
  expires_in_s    integer check (expires_in_s is null or expires_in_s > 0),    -- after acceptance
  note            text check (char_length(note) <= 280),
  status          sharing_request_status not null default 'pending',
  responded_at    timestamptz,
  created_at      timestamptz not null default now(),
  check (requester_id <> grantor_id)
);

create index if not exists sharing_requests_grantor_idx
  on public.sharing_requests(grantor_id, status, created_at desc);

create index if not exists sharing_requests_requester_idx
  on public.sharing_requests(requester_id, status, created_at desc);

-- Only one open request per direction per pair.
create unique index if not exists sharing_requests_pending_uq
  on public.sharing_requests(requester_id, grantor_id)
  where status = 'pending';


-- A granted, active permission to view.
create table if not exists public.sharing_permissions (
  id              uuid primary key default uuid_generate_v4(),
  grantor_id      uuid not null references public.users(id) on delete cascade,
  grantee_id      uuid not null references public.users(id) on delete cascade,
  scope           sharing_scope not null,
  granted_at      timestamptz not null default now(),
  expires_at      timestamptz,
  revoked_at      timestamptz,
  revoked_by      uuid references public.users(id),
  reason          text,
  consent_proof   jsonb not null default '{}'::jsonb,   -- {device_id, ip, ua, request_id}
  created_at      timestamptz not null default now(),
  check (grantor_id <> grantee_id)
);

-- One active per direction × scope. (Expired/revoked rows can accumulate.)
create unique index if not exists sharing_permissions_active_uq
  on public.sharing_permissions(grantor_id, grantee_id, scope)
  where revoked_at is null;

create index if not exists sharing_permissions_grantor_idx
  on public.sharing_permissions(grantor_id) where revoked_at is null;

create index if not exists sharing_permissions_grantee_idx
  on public.sharing_permissions(grantee_id) where revoked_at is null;

create index if not exists sharing_permissions_exp_idx
  on public.sharing_permissions(expires_at)
  where revoked_at is null and expires_at is not null;


-- The user's SOS fan-out list. May include non-users (phone only).
create table if not exists public.trusted_contacts (
  id              uuid primary key default uuid_generate_v4(),
  owner_id        uuid not null references public.users(id) on delete cascade,
  contact_user_id uuid references public.users(id) on delete set null,
  display_name    text not null,
  phone_e164      text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  email           text,
  priority        smallint not null default 1 check (priority between 1 and 5),
  sos_notify      boolean not null default true,
  created_at      timestamptz not null default now()
);

create index if not exists trusted_contacts_owner_idx
  on public.trusted_contacts(owner_id, priority);


-- Convenience view: the latest location visible to a given viewer.
create or replace view public.v_visible_locations as
select
  cl.*,
  u.display_name as owner_display_name,
  u.avatar_url   as owner_avatar_url,
  p.grantee_id   as viewer_id,
  p.scope        as granted_scope,
  p.expires_at   as scope_expires_at
from public.current_locations cl
join public.users u on u.id = cl.user_id
join public.sharing_permissions p on p.grantor_id = cl.user_id
where
  p.revoked_at is null
  and (p.expires_at is null or p.expires_at > now())
  and p.scope in ('live','last_known');

comment on view public.v_visible_locations is
  'Join of current_locations × sharing_permissions. A viewer''s row-level policy on current_locations must still hold; this view is a convenience, not a security bypass.';


-- Prevent a request from being created for a pair that already has an active permission.
create or replace function public.check_no_active_permission()
returns trigger as $$
begin
  if exists (
    select 1 from public.sharing_permissions
    where grantor_id = new.grantor_id
      and grantee_id = new.requester_id
      and revoked_at is null
      and (expires_at is null or expires_at > now())
      and scope = new.scope
  ) then
    raise exception 'already have active permission for (grantor=%, grantee=%, scope=%)',
      new.grantor_id, new.requester_id, new.scope
      using errcode = 'unique_violation';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists sharing_requests_no_dup on public.sharing_requests;
create trigger sharing_requests_no_dup
  before insert on public.sharing_requests
  for each row
  when (new.status = 'pending')
  execute function public.check_no_active_permission();
