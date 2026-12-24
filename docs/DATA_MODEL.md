# Data Model

Full DDL lives in [`db/migrations/`](../db/migrations/). This document summarises the shape, the index strategy, and the geospatial reasoning.

---

## Core tables

| Table | PK | Notes |
|---|---|---|
| `users` | `id` (= `auth.users.id`) | Settings in JSONB; soft-delete via `deleted_at` |
| `verified_phone_numbers` | `id` | Unique `(phone_e164)`, one `is_primary` per user |
| `otp_challenges` | `id` | Short-lived, service-role only |
| `devices` | `id` | Push tokens, ed25519 public key, `revoked_at` |
| `location_records` | `(user_id, captured_at, id)` | **Partitioned by month**, `geography(Point,4326)` |
| `current_locations` | `user_id` | One row per user, upserted on each fix |
| `sharing_requests` | `id` | Unique `(requester, grantor)` while `status='pending'` |
| `sharing_permissions` | `id` | Unique `(grantor, grantee, scope)` while active |
| `trusted_contacts` | `id` | Owner's SOS fan-out list |
| `geofences` | `id` | Circle OR polygon (check constraint) |
| `geofence_members` | `(geofence_id, user_id)` | Which users this fence watches |
| `geofence_events` | `id` | Enter/exit/dwell timeline |
| `emergency_events` | `id` | Open/ack'd/resolved SOS |
| `emergency_notifications` | `id` | Per-event per-contact delivery log |
| `notification_logs` | `id` | Push delivery receipts |
| `audit_logs` | `id` | **Append-only** |

---

## Geospatial choices

- **Column type:** `geography(Point, 4326)` (and `geography(Polygon, 4326)` for areas). Geography does distance calculations in metres on a sphere, which is what everyone wants for mobile-first products.
- **Index:** GIST on every geography column.
- **Queries:**
  - "within N metres of X" → `ST_DWithin(a, b, n_metres)`
  - "is P inside polygon F" → `ST_Covers(f.area, p)`
  - "distance from A to B" → `ST_Distance(a, b)` (metres)
- **Routes** are not stored as `LineString` — they are materialised on read from `location_records` ordered by `captured_at`.

---

## Partitioning

`location_records` is `partition by range (captured_at)`, monthly partitions named `location_records_yYYYYmMM`. Migration `004` bootstraps 4 months; `010.create_next_location_partition()` rolls forward and is called by:

- Supabase Scheduled Function (daily at 02:00 UTC), or
- a Vercel Cron that hits `POST /api/v1/internal/rollover` with a shared secret.

Old partitions can be **detached** (keeping data around in a parked schema), **dropped** (goodbye), or **compressed** (if you're on an extension like Timescale). We keep 12 months hot and detach the rest.

---

## Indices worth knowing

| Table | Index | Why |
|---|---|---|
| `verified_phone_numbers` | `uq(phone_e164)` | Phone-number lookup in discovery |
| `verified_phone_numbers` | `uq(user_id) WHERE is_primary` | Enforces one primary per user |
| `location_records` | `(user_id, captured_at desc)` | History timeline reads |
| `location_records` | GIST `(position)` | Spatial queries, geofence evaluation |
| `current_locations` | GIST `(position)` | "Who's nearby?" (admin only) |
| `sharing_permissions` | `uq(grantor, grantee, scope) WHERE revoked_at IS NULL` | One active per direction |
| `sharing_requests` | `uq(requester, grantor) WHERE status='pending'` | Prevents request spam |
| `sharing_permissions` | partial on `(expires_at)` | Expiry sweeper |
| `audit_logs` | `(actor_id, at desc)`, `(target_table, target_id)` | Review flows |

---

## The hot write path

```
device
  │ POST /api/v1/locations  { lat, lng, … }
  ▼
Next.js Route Handler
  │ auth check, Zod validate, rate-limit
  │ SELECT public.ingest_location(…)       ← one DB call does both writes + NOTIFY
  ▼
Postgres
  ├─ INSERT INTO location_records (append to monthly partition)
  ├─ INSERT ... ON CONFLICT (user_id) UPDATE current_locations
  ├─ AFTER INSERT trigger → evaluate_geofences(…) → geofence_events (if any)
  └─ pg_notify('loc_update', { user_id, lat, lng, … })
         │
         ▼
Supabase Realtime (dev) or WS gateway (prod)
  └─ fans out to subscribed viewers whose RLS grants them `current_locations`
```

A single idempotency check `(user_id, captured_at, device_id)` means device retries don't duplicate rows.

---

## Materialising routes and summaries

Rather than storing pre-computed trajectories, we expose two SQL helpers (not yet migrated in — added when `/api/v1/users/:id/location/history` is implemented):

```sql
-- Snap-to-line route for a time window, as GeoJSON LineString.
create or replace function public.route_as_geojson(
  p_user_id uuid, p_from timestamptz, p_to timestamptz
) returns jsonb language sql stable as $$
  select st_asgeojson(st_makeline(position::geometry order by captured_at))::jsonb
  from public.location_records
  where user_id = p_user_id and captured_at between p_from and p_to
$$;

-- Dwell clusters (DBSCAN-style), 100m radius, min 5 points.
create or replace function public.visited_places(
  p_user_id uuid, p_from timestamptz, p_to timestamptz
) returns table (cluster_id int, points jsonb, centre geography, started_at timestamptz, ended_at timestamptz)
language sql stable as $$
  with pts as (
    select id, position, captured_at,
           st_clusterdbscan(position::geometry, 0.001, 5) over () as cid
    from public.location_records
    where user_id = p_user_id and captured_at between p_from and p_to
  )
  select cid, jsonb_agg(id),
         st_centroid(st_collect(position::geometry))::geography,
         min(captured_at), max(captured_at)
  from pts where cid is not null group by cid
$$;
```

---

## What RLS enforces

- Every table with user-owned data has policies (see `009_rls_policies.sql`).
- The `v_visible_locations` view is a convenience; viewers must still pass the underlying `current_locations` policies.
- `audit_logs` has **no** UPDATE/DELETE policies — it's append-only even to the service role at the policy layer, and the role itself has `INSERT, SELECT` grants only.

---

## Retention and deletion

- `location_records` older than the user's retention setting (7/30/90/365d, or "never store") are pruned by a daily job (`delete from location_records where user_id=$1 and captured_at < now() - interval ...`).
- `current_locations` is cleared when a user turns sharing fully off.
- `audit_logs` is kept for 7 years, shipped daily to object storage with lock.
- Account deletion cascades through every FK (`on delete cascade`) and leaves a single `tombstoned_at` row in `audit_logs`.
