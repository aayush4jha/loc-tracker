-- ─────────────────────────────────────────────────────────────
-- 010  Triggers, views, helper functions
-- ─────────────────────────────────────────────────────────────

-- Append-only audit writer. Use from app code via SELECT public.audit(...).
create or replace function public.audit(
  p_action       audit_action,
  p_target_table text,
  p_target_id    uuid,
  p_before       jsonb,
  p_after        jsonb,
  p_ip           inet,
  p_ua           text,
  p_request_id   text
) returns void
language plpgsql
security definer
as $$
begin
  insert into public.audit_logs(
    actor_id, action, target_table, target_id, before, after, ip, ua, request_id
  ) values (
    auth.uid(), p_action, p_target_table, p_target_id, p_before, p_after, p_ip, p_ua, p_request_id
  );
end;
$$;


-- When a sharing_request flips to 'accepted', materialize the permission.
create or replace function public.on_sharing_request_accepted()
returns trigger as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    insert into public.sharing_permissions (
      grantor_id, grantee_id, scope, expires_at, consent_proof
    ) values (
      new.grantor_id,
      new.requester_id,
      new.scope,
      case when new.expires_in_s is null then null
           else now() + make_interval(secs => new.expires_in_s) end,
      jsonb_build_object('request_id', new.id)
    )
    on conflict (grantor_id, grantee_id, scope) where revoked_at is null do update
      set expires_at = excluded.expires_at,
          consent_proof = excluded.consent_proof;

    new.responded_at := now();

    perform public.audit(
      'share_accept',
      'sharing_requests',
      new.id,
      row_to_json(old)::jsonb,
      row_to_json(new)::jsonb,
      null, null, null
    );
  elsif new.status = 'rejected' and old.status is distinct from 'rejected' then
    new.responded_at := now();
    perform public.audit(
      'share_reject', 'sharing_requests', new.id,
      row_to_json(old)::jsonb, row_to_json(new)::jsonb,
      null, null, null
    );
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists sharing_request_accept_trg on public.sharing_requests;
create trigger sharing_request_accept_trg
  before update on public.sharing_requests
  for each row execute function public.on_sharing_request_accepted();


-- When a permission is revoked, notify listeners so viewers can drop the dot.
create or replace function public.on_permission_revoked()
returns trigger as $$
begin
  if new.revoked_at is not null and old.revoked_at is null then
    perform pg_notify(
      'permission_revoked',
      json_build_object(
        'grantor_id', new.grantor_id,
        'grantee_id', new.grantee_id,
        'scope', new.scope
      )::text
    );

    perform public.audit(
      'share_revoke', 'sharing_permissions', new.id,
      row_to_json(old)::jsonb, row_to_json(new)::jsonb,
      null, null, null
    );
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists sharing_permission_revoke_trg on public.sharing_permissions;
create trigger sharing_permission_revoke_trg
  after update on public.sharing_permissions
  for each row execute function public.on_permission_revoked();


-- After a location fix is appended, evaluate geofences for the owner.
create or replace function public.after_location_insert()
returns trigger as $$
begin
  perform public.evaluate_geofences(new.user_id, new.position, new.captured_at);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists location_records_geofence_trg on public.location_records;
create trigger location_records_geofence_trg
  after insert on public.location_records
  for each row execute function public.after_location_insert();


-- Rolling partition creator. Call from a daily cron (pg_cron) or an app-level scheduler.
create or replace function public.create_next_location_partition()
returns void
language plpgsql
as $$
declare
  m date := (date_trunc('month', now()) + interval '2 months')::date;
  part_name text := format('location_records_y%sm%s',
                            to_char(m, 'YYYY'),
                            to_char(m, 'MM'));
begin
  execute format(
    'create table if not exists public.%I partition of public.location_records
       for values from (%L) to (%L);',
    part_name, m, (m + interval '1 month')::date
  );
end;
$$;
