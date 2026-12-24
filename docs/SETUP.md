# Setup

Local development. Takes ~15 minutes if the prerequisites are installed.

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node | ≥ 20.11 | `brew install node@20` |
| pnpm | ≥ 9 | `npm i -g pnpm` |
| Docker | Latest | https://docker.com |
| Supabase CLI | ≥ 1.200 | `brew install supabase/tap/supabase` |
| Expo CLI | bundled with pnpm | — |

You will also need accounts for:
- **Supabase** (DB + Auth + Realtime + Storage) — free tier is fine for dev
- **Mapbox** (map tiles + geocoding) — free tier is fine
- **Twilio** (SMS OTP) — pay-as-you-go, or use Verify's free trial
- **Firebase** (FCM for Android push) — free
- **Apple Developer** (APNs for iOS push) — $99/yr, needed only for mobile prod builds

---

## 1. Clone and bootstrap

```bash
git clone https://github.com/aayush4jha/loc-tracker.git
cd loc-tracker
```

---

## 2. Database

```bash
cd db
supabase start
supabase db reset        # applies migrations + seed
```

This spins up Postgres 16 + PostGIS 3.4 at `postgresql://postgres:postgres@localhost:54322/postgres` and Studio at `http://localhost:54323`.

Note the keys printed at the end — you'll need `anon` and `service_role` for the web app.

---

## 3. Web app

```bash
cd ../web
cp .env.example .env.local
# fill in:
#   NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
#   NEXT_PUBLIC_SUPABASE_ANON_KEY=…
#   SUPABASE_SERVICE_ROLE_KEY=…
#   NEXT_PUBLIC_MAPBOX_TOKEN=pk.…
#   TWILIO_ACCOUNT_SID=…
#   TWILIO_AUTH_TOKEN=…
#   TWILIO_VERIFY_SERVICE_SID=…

pnpm install
pnpm dev
```

Open http://localhost:3000.

---

## 4. Mobile app

```bash
cd ../mobile
cp .env.example .env
# fill in:
#   EXPO_PUBLIC_SUPABASE_URL=…
#   EXPO_PUBLIC_SUPABASE_ANON_KEY=…
#   EXPO_PUBLIC_MAPBOX_TOKEN=…
#   EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3000

pnpm install
pnpm start
```

Then press `i` (iOS Simulator) or `a` (Android Emulator), or scan the QR code with Expo Go on your device.

---

## 5. WebSocket gateway (optional for dev)

Realtime in development is handled by Supabase Realtime (included in `supabase start`). The dedicated Node gateway is only needed for the production `wss://ws.loc-tracker.app` deployment.

If you want to run it locally:

```bash
cd ../ws
cp .env.example .env
pnpm install
pnpm dev                 # listens on :8787
```

---

## 6. Running the demo script

```bash
cd web
pnpm run demo:simulate   # spawns two synthetic clients that discover each other,
                         # exchange a share, and publish fixes along a route.
```

Watch them appear on `http://localhost:3000/dashboard/map`.

---

## 7. Env var cheat sheet

| Var | Where | What |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | web, mobile | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web, mobile | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | web (server only) | Elevated key — server-side only |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | web, mobile | Public Mapbox token |
| `TWILIO_ACCOUNT_SID` / `_AUTH_TOKEN` / `_VERIFY_SERVICE_SID` | web | SMS OTP |
| `FCM_SERVER_KEY` | web | Android push |
| `APNS_KEY_ID` / `_TEAM_ID` / `_BUNDLE_ID` / `_KEY_P8` | web | iOS push |
| `REDIS_URL` | web, ws | Presence + rate limit |
| `WS_PUBLIC_URL` | web | e.g. `wss://ws.loc-tracker.app` or `ws://localhost:8787` |
| `SESSION_COOKIE_SECRET` | web | 32+ bytes random |
| `AUDIT_LOG_BUCKET` | web | S3 bucket for immutable audit archives |

Every secret has a corresponding entry in Vercel/Fly production environment. Nothing is checked in.

---

## 8. Troubleshooting

- **Mapbox tiles grey** — check `NEXT_PUBLIC_MAPBOX_TOKEN`, make sure it's a public token (prefix `pk.`).
- **OTP never arrives in dev** — Twilio Verify in trial mode only sends to verified numbers; use the Supabase phone-auth "magic code" test mode via `supabase config` for free testing.
- **PostGIS extension missing** — the migration `001_init.sql` creates it with `create extension if not exists postgis;` — make sure your Supabase project has PostGIS enabled in the dashboard.
- **Expo background location** — on iOS, needs `UIBackgroundModes` → `location` in `app.json`, already set.
