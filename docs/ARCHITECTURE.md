# Architecture

> A system designed for truthful location sharing: consent-first, offline-honest, horizontally scalable.

---

## 1. Design principles

1. **Consent is a hard gate.** A location crossing a user boundary (from Alice's device → Bob's screen) requires a cryptographically signed, revocable permission record. No permission, no data.
2. **The device is the only source of truth.** We never synthesize a location from a phone number, IP, or other side-channel. Only the owning device publishes.
3. **Offline is honest.** When we don't have a fresh fix, we say so — timestamped and marked historical. We never extrapolate.
4. **Private by default.** All sharing is time-boxed, revocable, and audit-logged. Row-Level Security is the final line of defense.
5. **Scale is horizontal.** Stateless app servers, Postgres for durable state, Redis for ephemeral presence, Mapbox for tile offload.

---

## 2. Component map

```
┌─────────────────────────────────────────────────────────────┐
│  Clients                                                     │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │  Web (Next)  │    │ iOS (Expo)   │    │ Android(Expo)│  │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘  │
└─────────┼──────────────────┼──────────────────┼────────────┘
          │ HTTPS/WSS         │                  │
          ▼                   ▼                  ▼
┌─────────────────────────────────────────────────────────────┐
│  Edge (Vercel)                                               │
│  ┌──────────────────────────┐  ┌───────────────────────┐    │
│  │  Next.js Route Handlers  │  │  Static + SSR pages   │    │
│  │  /api/auth /api/share    │  │  marketing, dashboard │    │
│  │  /api/discover /api/geo  │  └───────────────────────┘    │
│  └───────────┬──────────────┘                                │
└──────────────┼──────────────────────────────────────────────┘
               │
               ├──────────────► Supabase Auth (phone + OTP)
               │
               ├──────────────► Postgres 16 + PostGIS 3.4
               │                   • users, sharing_permissions
               │                   • location_records (partitioned)
               │                   • current_locations (geography)
               │                   • geofences, emergency_events
               │                   • audit_logs (append-only)
               │
               ├──────────────► Redis (presence, rate limits, OTP cache)
               │
               ├──────────────► WS Gateway (Node + ws, Fly.io)
               │                   • authenticates JWT
               │                   • subscribes to Postgres NOTIFY
               │                   • fans out live fixes to viewers
               │
               ├──────────────► Twilio (SMS OTP)
               │
               └──────────────► FCM / APNs (push for share requests + SOS)
```

---

## 3. Primary flows

### 3.1 Discovery → consent → first fix

```
Alice                   Edge/API                 Postgres            Bob (device)
  │  POST /discover       │                        │                     │
  │  { phone: +91… }      │                        │                     │
  ├──────────────────────►│  lookup verified_phone │                     │
  │                       ├───────────────────────►│                     │
  │  200 { user_id, name }│◄───────────────────────┤                     │
  │                       │                        │                     │
  │  POST /share/request  │                        │                     │
  ├──────────────────────►│  insert sharing_req    │                     │
  │                       ├───────────────────────►│                     │
  │                       │                        │  LISTEN share_req   │
  │                       │                        │────────────────────►│
  │                       │                        │                     │ push notification
  │                       │                        │                     │ (FCM/APNs)
  │                       │                        │                     │
  │                       │                        │     POST /share/respond
  │                       │                        │◄─────────────────────┤
  │                       │  insert permission      │                     │
  │                       │  expires_at = now+24h   │                     │
  │                       │                        │                     │ start publishing
  │                       │                        │     POST /locations │
  │                       │                        │◄─────────────────────┤
  │                       │  NOTIFY loc_update      │                     │
  │  WS: loc_update       │◄───────────────────────┤                     │
  │◄──────────────────────┤                        │                     │
```

### 3.2 Offline scenarios

| Scenario | Device behaviour | Server behaviour | UI |
|---|---|---|---|
| **S1**: No internet, GPS on | Buffer fixes in SQLite with `captured_at`. Flush on reconnect if user allowed sync. | Accept backdated fixes, store with `is_live=false`. | Dot shown with "offline, syncing…" halo. |
| **S2**: GPS off | Stop publishing. Last fix is left. | Nothing new ingested. | Dot greyed, "GPS off — last seen X ago". Never fabricate. |
| **S3**: Phone off | Nothing. | Nothing. | Last known location, large historical banner, no accuracy circle. |
| **S4**: No internet, no cell | Buffer locally. Optional, opt-in Bluetooth relay broadcasts a signed envelope that a bystander's app can forward. | Validates envelope signature + freshness before accepting. | Same as S1 while buffered. |

Details in [`OFFLINE.md`](OFFLINE.md).

---

## 4. Data model (summary)

Full DDL in [`DATA_MODEL.md`](DATA_MODEL.md) and [`db/migrations/`](../db/migrations/).

- `users` — identity, display name, avatar, settings (JSONB)
- `verified_phone_numbers` — one row per owned number, with verification proof
- `devices` — per-install, FCM/APNs token, revocable
- `location_records` — append-only history, `geography(Point,4326)`, partitioned by month
- `current_locations` — one row per user, upserted on each fix
- `sharing_permissions` — grantor → grantee, `expires_at`, `scope` enum, `revoked_at`
- `sharing_requests` — pending/accepted/rejected invitations
- `trusted_contacts` — SOS fan-out list
- `geofences` — polygon or circle, owner, name, alerts enabled
- `geofence_events` — enter/exit timeline
- `emergency_events` — SOS record with status, resolver, resolver_notes
- `notification_logs` — delivery receipts
- `audit_logs` — every privacy-touching action, append-only

All tables with sensitive data are protected by RLS policies.

---

## 5. Realtime path

Live fixes are **not** carried through Next.js Route Handlers. The hot path:

```
device ──POST /loc──► Edge ──INSERT──► Postgres
                                        │ trigger: NOTIFY loc_update:<grantee_id>
                                        ▼
                                WS Gateway ──send──► viewing clients
```

- Writes are idempotent via `(user_id, captured_at)`.
- The WS Gateway holds a single `LISTEN` per channel per grantee.
- A heartbeat ping every 20s keeps NAT state alive.
- Clients resubscribe on reconnect and backfill the last 60 seconds via REST.

For scale beyond a single gateway node, the NOTIFY stream is bridged to Redis pub/sub so N gateways can each hold a shard of viewer connections.

---

## 6. Horizontal scaling

| Layer | Scale method | Bottleneck |
|---|---|---|
| Edge pages & API | Vercel serverless, autoscales | Cold start for rare routes |
| WS gateway | N instances behind sticky LB, Redis bridge | Open connection count per node |
| Postgres | Vertical first, then read replicas for queries | Writes to `location_records` — mitigated by monthly partitioning |
| Redis | Managed cluster (Upstash/Elasticache) | Presence memory |

A single WS node (4 vCPU) comfortably holds ~30k concurrent viewers. The write path in Postgres (unlogged staging + periodic flush to partitioned table) supports >10k fixes/sec on a `db-m5.2xlarge`.

---

## 7. Observability

- **Logs**: structured JSON, shipped to Axiom/Logtail.
- **Metrics**: Prometheus-compatible exporter on the WS gateway, Vercel's built-in for edge.
- **Traces**: OpenTelemetry, viewer → API → DB spans.
- **Alerts**: PagerDuty hooks for p95 fix latency, OTP delivery failure rate, auth error spike.

---

## 8. What we explicitly do not do

- We do not purchase or ingest third-party location data sets.
- We do not infer location from IP beyond a coarse "country" used for i18n and compliance.
- We do not share location with carriers or governments except under valid lawful process, which is handled manually by legal — never via automation.
- We do not use "find my phone"-style peer scanning without each peer's informed consent and a visible UI indicator while it is active.
