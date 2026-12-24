-- ─────────────────────────────────────────────────────────────
-- seed.sql   Development data only. Never load in production.
-- ─────────────────────────────────────────────────────────────

-- Four synthetic users.
with new_auth as (
  insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
  values
    ('11111111-1111-1111-1111-111111111111', 'alice@dev.local',  crypt('password', gen_salt('bf')), now(), '{"display_name":"Alice"}'),
    ('22222222-2222-2222-2222-222222222222', 'bob@dev.local',    crypt('password', gen_salt('bf')), now(), '{"display_name":"Bob"}'),
    ('33333333-3333-3333-3333-333333333333', 'carol@dev.local',  crypt('password', gen_salt('bf')), now(), '{"display_name":"Carol"}'),
    ('44444444-4444-4444-4444-444444444444', 'dan@dev.local',    crypt('password', gen_salt('bf')), now(), '{"display_name":"Dan"}')
  on conflict (id) do nothing
  returning id
) select count(*) from new_auth;

-- Verified numbers.
insert into public.verified_phone_numbers (user_id, phone_e164, is_primary)
values
  ('11111111-1111-1111-1111-111111111111', '+919000000001', true),
  ('22222222-2222-2222-2222-222222222222', '+919000000002', true),
  ('33333333-3333-3333-3333-333333333333', '+919000000003', true),
  ('44444444-4444-4444-4444-444444444444', '+919000000004', true)
on conflict (phone_e164) do nothing;

-- Alice allows Bob to see her live location for 24h.
insert into public.sharing_permissions (grantor_id, grantee_id, scope, expires_at, consent_proof)
values (
  '11111111-1111-1111-1111-111111111111',
  '22222222-2222-2222-2222-222222222222',
  'live',
  now() + interval '1 day',
  '{"seed": true}'::jsonb
) on conflict (grantor_id, grantee_id, scope) where revoked_at is null do nothing;

-- A couple of recent fixes for Alice around Surat, India.
select public.ingest_location(
  '11111111-1111-1111-1111-111111111111',
  null,
  21.1702 + i*0.0005, 72.8311 + i*0.0005,
  7.5, 1.2, 143, 12.3, 72, false, 'device'::location_source,
  now() - make_interval(secs => i * 15)
) from generate_series(0, 20) i;

-- A home geofence for Alice.
insert into public.geofences (owner_id, name, shape, center, radius_m)
values (
  '11111111-1111-1111-1111-111111111111',
  'Home',
  'circle',
  st_setsrid(st_makepoint(72.8311, 21.1702), 4326)::geography,
  200
) on conflict do nothing;
