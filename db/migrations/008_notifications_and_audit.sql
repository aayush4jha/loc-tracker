-- ─────────────────────────────────────────────────────────────
-- 008  Notification log + append-only audit log
-- ─────────────────────────────────────────────────────────────

create table if not exists public.notification_logs (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  device_id       uuid references public.devices(id) on delete set null,
  kind            text not null,
  payload         jsonb not null default '{}'::jsonb,
  sent_at         timestamptz not null default now(),
  delivered_at    timestamptz,
  clicked_at      timestamptz,
  error           text
);

create index if not exists notification_logs_user_idx
  on public.notification_logs(user_id, sent_at desc);


-- Audit log is append-only: app role has INSERT/SELECT only (see 009_rls_policies).
create table if not exists public.audit_logs (
  id              uuid primary key default uuid_generate_v4(),
  actor_id        uuid references public.users(id) on delete set null,
  action          audit_action not null,
  target_table    text,
  target_id       uuid,
  before          jsonb,
  after           jsonb,
  ip              inet,
  ua              text,
  request_id      text,
  at              timestamptz not null default now()
);

create index if not exists audit_logs_actor_idx on public.audit_logs(actor_id, at desc);
create index if not exists audit_logs_target_idx on public.audit_logs(target_table, target_id);
create index if not exists audit_logs_at_idx on public.audit_logs(at desc);
