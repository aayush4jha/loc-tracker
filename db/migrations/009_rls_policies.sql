-- ─────────────────────────────────────────────────────────────
-- 009  Row-Level Security policies
--
-- Rule of thumb:
--   • Owner can always read/write their own row.
--   • A viewer with an active, non-expired, non-revoked permission
--     can read the owner's current location and (if scope=history) history.
--   • Service role bypasses RLS (used only server-side by trusted code).
-- ─────────────────────────────────────────────────────────────

-- users --------------------------------------------------------
alter table public.users enable row level security;

create policy users_self_read on public.users
  for select using (auth.uid() = id);

create policy users_discoverable_read on public.users
  for select using (
    coalesce((settings->>'discoverable_by_phone')::boolean, false) = true
    and deleted_at is null
  );

create policy users_self_update on public.users
  for update using (auth.uid() = id) with check (auth.uid() = id);


-- verified_phone_numbers --------------------------------------
alter table public.verified_phone_numbers enable row level security;

create policy phones_self_read on public.verified_phone_numbers
  for select using (auth.uid() = user_id);

create policy phones_self_write on public.verified_phone_numbers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- otp_challenges ---------------------------------------------- (service-role only; no user-level policy)
alter table public.otp_challenges enable row level security;


-- devices -----------------------------------------------------
alter table public.devices enable row level security;

create policy devices_self on public.devices
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- location_records (history) ---------------------------------
alter table public.location_records enable row level security;

create policy loc_history_self on public.location_records
  for select using (auth.uid() = user_id);

create policy loc_history_shared on public.location_records
  for select using (
    exists (
      select 1 from public.sharing_permissions p
      where p.grantor_id = location_records.user_id
        and p.grantee_id = auth.uid()
        and p.revoked_at is null
        and (p.expires_at is null or p.expires_at > now())
        and p.scope = 'history'
    )
  );

create policy loc_history_self_write on public.location_records
  for insert with check (auth.uid() = user_id);


-- current_locations ------------------------------------------
alter table public.current_locations enable row level security;

create policy cl_self_read on public.current_locations
  for select using (auth.uid() = user_id);

create policy cl_shared_read on public.current_locations
  for select using (
    exists (
      select 1 from public.sharing_permissions p
      where p.grantor_id = current_locations.user_id
        and p.grantee_id = auth.uid()
        and p.revoked_at is null
        and (p.expires_at is null or p.expires_at > now())
        and p.scope in ('live','last_known')
    )
  );

create policy cl_self_write on public.current_locations
  for insert with check (auth.uid() = user_id);
create policy cl_self_update on public.current_locations
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- sharing_requests -------------------------------------------
alter table public.sharing_requests enable row level security;

create policy sr_either_read on public.sharing_requests
  for select using (auth.uid() = requester_id or auth.uid() = grantor_id);

create policy sr_requester_insert on public.sharing_requests
  for insert with check (auth.uid() = requester_id);

-- Only the grantor can transition pending → accepted/rejected.
create policy sr_grantor_update on public.sharing_requests
  for update using (auth.uid() = grantor_id) with check (auth.uid() = grantor_id);

-- Requester can cancel their own pending request.
create policy sr_requester_cancel on public.sharing_requests
  for update using (auth.uid() = requester_id and status = 'pending')
            with check (auth.uid() = requester_id and status = 'cancelled');


-- sharing_permissions ----------------------------------------
alter table public.sharing_permissions enable row level security;

create policy sp_either_read on public.sharing_permissions
  for select using (auth.uid() = grantor_id or auth.uid() = grantee_id);

-- Permissions are created server-side after request acceptance; no direct inserts.
create policy sp_grantor_revoke on public.sharing_permissions
  for update using (auth.uid() = grantor_id or auth.uid() = grantee_id)
            with check (auth.uid() = grantor_id or auth.uid() = grantee_id);


-- trusted_contacts -------------------------------------------
alter table public.trusted_contacts enable row level security;

create policy tc_owner on public.trusted_contacts
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);


-- geofences --------------------------------------------------
alter table public.geofences enable row level security;

create policy gf_owner on public.geofences
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);


-- geofence_members -------------------------------------------
alter table public.geofence_members enable row level security;

create policy gfm_owner_or_self on public.geofence_members
  for select using (
    auth.uid() = user_id
    or exists (select 1 from public.geofences g where g.id = geofence_id and g.owner_id = auth.uid())
  );

create policy gfm_owner_write on public.geofence_members
  for all
  using (exists (select 1 from public.geofences g where g.id = geofence_id and g.owner_id = auth.uid()))
  with check (exists (select 1 from public.geofences g where g.id = geofence_id and g.owner_id = auth.uid()));


-- geofence_events --------------------------------------------
alter table public.geofence_events enable row level security;

create policy gfe_owner_or_self on public.geofence_events
  for select using (
    auth.uid() = user_id
    or exists (select 1 from public.geofences g where g.id = geofence_id and g.owner_id = auth.uid())
  );


-- emergency_events -------------------------------------------
alter table public.emergency_events enable row level security;

create policy sos_self on public.emergency_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Trusted contacts can read open SOS events they were notified about.
create policy sos_contact_read on public.emergency_events
  for select using (
    exists (
      select 1
      from public.emergency_notifications n
      join public.trusted_contacts tc on tc.id = n.contact_id
      where n.event_id = emergency_events.id
        and tc.contact_user_id = auth.uid()
    )
  );


-- emergency_notifications ------------------------------------
alter table public.emergency_notifications enable row level security;

create policy sos_notif_owner_read on public.emergency_notifications
  for select using (
    exists (select 1 from public.emergency_events e where e.id = event_id and e.user_id = auth.uid())
  );


-- notification_logs ------------------------------------------
alter table public.notification_logs enable row level security;

create policy nl_self on public.notification_logs
  for select using (auth.uid() = user_id);


-- audit_logs -------------------------------------------------
alter table public.audit_logs enable row level security;

-- The actor can see their own audit trail. Admins (handled via a Postgres role) see all.
create policy audit_self on public.audit_logs
  for select using (auth.uid() = actor_id);

-- No UPDATE or DELETE policies — audit_logs is append-only for all app roles.


-- Revoke dangerous grants from authenticated users on audit_logs and otp_challenges.
revoke insert, update, delete on public.audit_logs from authenticated;
revoke all on public.otp_challenges from authenticated;
grant  insert on public.audit_logs to authenticated;    -- writes go through a definer function; direct insert is still blocked by RLS absence of a policy.
