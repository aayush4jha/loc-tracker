# Deployment

Production runbook. Each environment (staging, prod) has its own Supabase project, Vercel project, Mapbox token, and Twilio service.

---

## Topology

```
                           ┌─────────────────────┐
         users ────────────┤ Vercel Edge Network │────► Next.js web (SSR + Route Handlers)
                           └──────────┬──────────┘
                                      │
                   ┌──────────────────┼──────────────────────┐
                   ▼                  ▼                      ▼
         ┌────────────────┐  ┌────────────────┐    ┌────────────────┐
         │  Supabase      │  │  Twilio Verify │    │  Upstash Redis │
         │  (Postgres +   │  │                │    │  (rate limit,  │
         │   PostGIS +    │  │                │    │   presence)    │
         │   Auth +       │  └────────────────┘    └────────────────┘
         │   Realtime +   │
         │   Storage)     │
         └────────────────┘

         Mobile (Expo) ───► same APIs + Supabase Realtime
```

For scale beyond a single Supabase Realtime cluster, add a dedicated WS gateway on Fly.io that bridges `pg_notify` → Redis pub/sub → N websocket nodes behind a sticky LB (see `docs/ARCHITECTURE.md`).

---

## 1. First-time setup (prod)

### 1.1 Supabase project
1. `supabase projects create loc-tracker-prod --org <org-id> --region <nearest>`
2. Enable PostGIS in Database → Extensions.
3. Link locally and push migrations:
   ```bash
   cd db
   supabase link --project-ref <ref>
   supabase db push             # applies every file in migrations/
   ```
4. In Auth → Providers, enable Email + Password and Phone (Twilio).
5. Database → Replication: ensure `supabase_realtime` publication includes the tables listed in `011_realtime.sql`.
6. Note the project URL, anon key, and service-role key.

### 1.2 Vercel project
```bash
cd web
vercel link
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add NEXT_PUBLIC_MAPBOX_TOKEN production
vercel env add TWILIO_ACCOUNT_SID production
vercel env add TWILIO_AUTH_TOKEN production
vercel env add TWILIO_VERIFY_SERVICE_SID production
vercel env add REDIS_URL production
vercel env add SESSION_COOKIE_SECRET production    # 32 random bytes
vercel deploy --prod
```

### 1.3 Mapbox
- Create a token scoped to `styles:read` + `fonts:read` + `tiles:read`.
- Restrict by URL to the production domain only.

### 1.4 Twilio Verify
- Create a Verify service with brand "loc-tracker" and SMS + voice channels.
- Restrict IP range on the auth token to your Vercel egress block (requested from Vercel support).

### 1.5 Upstash Redis
- Free tier is fine to start. 1 database, global replication off.
- Copy the REST URL + token into Vercel env.

### 1.6 Mobile
- EAS Build account.
- `eas build --platform ios --profile production` and `--platform android`.
- iOS: add the APNs key in App Store Connect and in Supabase Auth → Templates → SMS/Push.
- Android: add Firebase project, upload `google-services.json` to EAS secrets.

---

## 2. CI/CD

GitHub Actions workflow in `.github/workflows/ci.yml`:

- On PR: typecheck + lint + unit tests + build (web) + typecheck (mobile).
- On push to `main`: above + `vercel --prod` for web + `eas build --auto-submit` tagged runs for mobile.

See `.github/workflows/ci.yml`.

---

## 3. Database changes

Every schema change is a new, additive migration in `db/migrations/` with a leading number. **Never edit a past migration in place.** Workflow:

```bash
cd db
supabase migration new add_something_cool
# edit the generated file
supabase db reset      # verifies it applies cleanly from scratch
git commit -am "db: add_something_cool"
```

In prod: `supabase db push` after the PR merges. For breaking changes use the expand/contract pattern (add column, backfill, swap reads, drop old column — four deploys).

---

## 4. Partitions

`location_records` is monthly-partitioned. Migration 010 ships `create_next_location_partition()`.

Schedule it via Supabase Scheduled Function (Database → Cron):
```sql
select cron.schedule('loc-partition', '0 2 * * *', $$ select public.create_next_location_partition(); $$);
```

Also schedule the yearly detach/drop for old partitions once your retention policy is final.

---

## 5. Observability

- **Web**: Vercel's built-in logs and analytics.
- **Supabase**: Log Explorer for Postgres + Auth + Realtime.
- **Twilio**: delivery dashboard on the Verify service.
- **Custom**: ship structured logs from Route Handlers to Axiom/Logtail via `pino + pino-pretty` (not included in this scaffold; drop-in later).

Alerts to configure:
- p95 of `/api/v1/locations` POST > 500ms
- OTP delivery failure rate > 5% over 10m
- RLS denial spike (potential enumeration attempt)
- Failed login rate on any single account > 20/min

---

## 6. Secrets

Secrets live in Vercel/Fly environment variables **per environment**. Never:
- commit real `.env`
- share service-role keys over Slack or email
- reuse keys across staging and prod

Rotate quarterly. Rotate immediately on any suspected exposure; the rotation procedure is:

1. In Supabase dashboard: Settings → API → Reset service role key.
2. Update Vercel env: `vercel env rm SUPABASE_SERVICE_ROLE_KEY production && vercel env add …`.
3. Redeploy.
4. The old key is dead the moment you reset — you will have a 2-5 minute window where old deployments serve 401. Prefer a scheduled rotation over an ad-hoc one.

---

## 7. Backups and disaster recovery

- Supabase runs continuous PITR on Pro and above.
- Keep an additional daily `pg_dump` export in S3 with Object Lock (compliance archive).
- `audit_logs` is additionally streamed to immutable S3 daily via a scheduled function.
- Target RPO: 5 minutes. Target RTO: 2 hours.

---

## 8. Scale-out checkpoints

| Load | Change |
|---|---|
| 100k DAU | Enable Supabase read replica, route `GET /history` and dashboard reads to it |
| 500k DAU | Move presence + rate limits to Upstash Redis global; add Fly.io WS gateway tier |
| 2M DAU  | Shard `location_records` by user_id hash + month; add Timescale/compression |
| 10M+    | Introduce a dedicated ingest service that buffers → batches to Postgres COPY |

---

## 9. Compliance checklist

Before shipping to real users in India / EU:

- [ ] Privacy policy published and version-pinned.
- [ ] DPIA done — see `docs/PRIVACY_IMPACT.md` (not yet written).
- [ ] DPA signed with Supabase, Vercel, Twilio, Upstash, Mapbox.
- [ ] Data residency confirmed — Supabase project in `ap-south-1` for Indian users.
- [ ] Deletion endpoint tested end-to-end.
- [ ] Audit retention 7 years confirmed.
- [ ] Security contact `security@loc-tracker.app` monitored.
