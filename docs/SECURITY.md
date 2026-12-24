# Security & Privacy

> Location data is intimate. We design to minimize what is collected, shorten how long we hold it, and make every disclosure explicit, auditable, and revocable.

---

## 1. Threat model

Primary adversaries we design against:

| Adversary | Goal | Our mitigation |
|---|---|---|
| Stalker / abuser with the victim's phone number | Learn victim's current location | Consent is required; victim can block sender; never auto-accept; "share request" notifications cannot be hidden by sender; no silent-share mode |
| Credential stuffer | Take over an account | Password + phone-OTP, rate limits, device-bound sessions, breach-password check |
| Opportunistic server compromise | Dump the location database | PostGIS data is RLS-protected at the DB layer; service role key stays server-side; backups are encrypted with KMS |
| Malicious insider | Read any user's location | RLS applies even to the service role for operational routes; audit log records every read; background checks for staff with prod-DB access |
| Network attacker (coffee-shop Wi-Fi) | MITM fixes in flight | TLS everywhere, HSTS, certificate pinning in mobile app |
| Abusive sharer | Weaponize a granted share | Grantee can revoke at any time with a 2-tap UI; revocations propagate <1s via WS |

Out of scope for v1:
- Hardware root compromise on the victim's own device.
- Lawful-process disclosure (handled manually by legal, outside automation).

---

## 2. Consent lifecycle

Every disclosure of one user's location to another is backed by a row in `sharing_permissions`:

```sql
create table sharing_permissions (
  id              uuid primary key,
  grantor_id      uuid references users(id) on delete cascade,  -- whose location
  grantee_id      uuid references users(id) on delete cascade,  -- who can see it
  scope           sharing_scope not null,                       -- 'live' | 'last_known' | 'history'
  granted_at      timestamptz not null default now(),
  expires_at      timestamptz,                                   -- null = indefinite (must be renewed yearly)
  revoked_at      timestamptz,
  revoked_by      uuid references users(id),
  reason          text,                                          -- optional user-provided reason
  consent_proof   jsonb not null                                 -- device_id, ip, ua, request_id
);
```

**Enforcement:** every read of a non-self location goes through the view `v_visible_locations` which joins `current_locations` with `sharing_permissions` where `revoked_at is null and (expires_at is null or expires_at > now())`.

**UX guarantees:**
- The grantor can revoke with one tap; the UI confirms within one second.
- The grantor sees a persistent "N people can see your location" badge whenever any permission is live.
- Every grant shows the grantee's name and avatar — never just a phone number.
- Yearly renewal prompts for indefinite shares; lapsed shares auto-expire.

---

## 3. Authentication

Supabase Auth is used as the identity provider.

- **Primary factor:** email + password (bcrypt, cost 12) or passkey (WebAuthn).
- **Second factor:** SMS OTP via Twilio Verify, 6 digits, 5-minute TTL, 3 attempts before cooldown.
- **OTP hardening:** Redis-backed counter `otp:{e164}:hour` capped at 5; abusive E.164 patterns (sequential, carrier prefixes) blocked.
- **Sessions:** JWT, 1h access + 30d refresh, bound to `device_id`. Server-side revocation on password change or device logout.

### Phone-number ownership
A phone number is only considered "verified for discovery" after an SMS OTP challenge sent to that number is answered within 5 minutes. Row is written to `verified_phone_numbers` with the proof.

---

## 4. Transport & at-rest encryption

- **Transport:** TLS 1.3 everywhere. HSTS `max-age=63072000; includeSubDomains; preload`. The mobile app pins the Supabase and WS gateway certificates.
- **At rest:** Postgres encrypted volumes (AES-256). Backups encrypted with per-environment KMS keys, rotated quarterly.
- **Secrets:** `.env` files are gitignored. Production secrets live in Vercel/Fly environment, never in images.
- **Field-level (optional):** `trusted_contacts.phone_hash` stores HMAC-SHA256 of the number keyed by a server-only pepper so a DB dump does not directly reveal contact graphs.

---

## 5. Row-Level Security

Every table with user-owned data has policies. Representative examples:

```sql
alter table current_locations enable row level security;

-- Users can always read their own location.
create policy self_read on current_locations
  for select using (user_id = auth.uid());

-- Users can read locations they have an active permission for.
create policy grant_read on current_locations
  for select using (
    exists (
      select 1 from sharing_permissions p
      where p.grantor_id = current_locations.user_id
        and p.grantee_id = auth.uid()
        and p.revoked_at is null
        and (p.expires_at is null or p.expires_at > now())
        and p.scope in ('live', 'last_known')
    )
  );

-- Only the owning user can insert or update their own current location.
create policy self_write on current_locations
  for insert with check (user_id = auth.uid());
create policy self_update on current_locations
  for update using (user_id = auth.uid());
```

Service-role operations (e.g. background jobs) use `set local role` to drop to a scoped role that still respects RLS where appropriate.

---

## 6. Rate limiting

Redis token bucket, keyed by (user_id, route) and (ip, route):

| Route | Limit | Burst |
|---|---|---|
| `POST /api/auth/otp` | 5 / hour | 2 |
| `POST /api/auth/verify` | 10 / hour | 3 |
| `POST /api/discover` | 30 / day | 10 |
| `POST /api/share/request` | 20 / day | 5 |
| `POST /api/locations` | 60 / minute | 10 |
| `GET  /api/history` | 100 / hour | 20 |

A 429 includes `Retry-After`.

---

## 7. Audit log

Every write to a privacy-touching table triggers a row in `audit_logs`:

- Who did it (`actor_id`, `device_id`, `ip`, `ua`).
- What happened (`action`, `table`, `row_id`, `before`, `after`).
- When (`at`).

`audit_logs` is append-only (no UPDATE/DELETE grant to app roles) and shipped daily to immutable storage (S3 Object Lock, 7-year retention).

---

## 8. Data retention

| Table | Default retention | User control |
|---|---|---|
| `location_records` (history) | 90 days | User can set 7/30/90/365 days or "do not keep history" |
| `current_locations` | Latest only | Cleared when the user disables sharing globally |
| `audit_logs` | 7 years | Regulatory — not user-adjustable |
| `notification_logs` | 30 days | Not user-adjustable |
| `emergency_events` | 2 years | User can request deletion after 90 days |

Account deletion is a hard delete of all PII and a tombstone in `audit_logs` within 30 days, per GDPR Art. 17 / DPDPA 2023 Sec. 12.

---

## 9. Secure defaults

- New accounts: location sharing **off**, history **off**, geofencing **off**.
- First share grant always shows a one-time "what this means" screen with revoke path.
- SOS requires a 1-second long-press confirm to prevent pocket-dial activation.
- Mock location detection: fixes with `is_mocked=true` are stored but tagged and never displayed as live to viewers.

---

## 10. Responsible disclosure

`security@` contact in the public footer. 90-day coordinated disclosure, hall of fame, cash reward for critical findings. See `SECURITY.md` in the project root (to be added before public launch).
