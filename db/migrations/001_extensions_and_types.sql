-- ─────────────────────────────────────────────────────────────
-- 001  Extensions and enum types
-- ─────────────────────────────────────────────────────────────

create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";
create extension if not exists "postgis";
create extension if not exists "btree_gist";
create extension if not exists "pg_stat_statements";

-- Scope of a sharing permission.
do $$ begin
  create type sharing_scope as enum ('live', 'last_known', 'history');
exception when duplicate_object then null; end $$;

-- Status of a sharing request.
do $$ begin
  create type sharing_request_status as enum ('pending', 'accepted', 'rejected', 'cancelled', 'expired');
exception when duplicate_object then null; end $$;

-- A device's current location availability.
do $$ begin
  create type location_availability as enum (
    'live',         -- fresh fix within ttl
    'buffering',    -- device offline, buffering locally
    'gps_off',      -- owner has turned GPS off
    'stale',        -- no heartbeat for > ttl
    'unknown'       -- never had a fix
  );
exception when duplicate_object then null; end $$;

-- Where a location record came from.
do $$ begin
  create type location_source as enum (
    'device',       -- direct from the owner's device
    'buffered',     -- from the device's offline buffer on reconnect
    'relay'         -- forwarded via Nearby Relay (BLE, signed envelope)
  );
exception when duplicate_object then null; end $$;

-- Shape of a geofence.
do $$ begin
  create type geofence_shape as enum ('circle', 'polygon');
exception when duplicate_object then null; end $$;

-- Geofence event kind.
do $$ begin
  create type geofence_event_kind as enum ('enter', 'exit', 'dwell');
exception when duplicate_object then null; end $$;

-- SOS lifecycle.
do $$ begin
  create type sos_status as enum ('open', 'acknowledged', 'resolved', 'false_alarm');
exception when duplicate_object then null; end $$;

-- Audit action.
do $$ begin
  create type audit_action as enum (
    'create', 'update', 'delete',
    'login', 'logout',
    'otp_send', 'otp_verify', 'otp_fail',
    'share_request', 'share_accept', 'share_reject', 'share_revoke',
    'sos_open', 'sos_resolve',
    'location_read', 'location_write',
    'geofence_cross'
  );
exception when duplicate_object then null; end $$;

-- Helper: a function to keep updated_at honest.
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;
