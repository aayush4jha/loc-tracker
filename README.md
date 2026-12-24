# loc-tracker

A production-grade, real-time people location intelligence platform.

Phone-number based discovery → explicit consent → live GPS sharing on an interactive map, with geofencing, location history, and emergency SOS.

Built with a premium, futuristic interface. Scalable to millions of users.

---

## What this is

A commercially viable SaaS where a user can:

1. Enter a verified phone number.
2. Request to see that person's live location.
3. The recipient explicitly accepts or rejects.
4. On accept, their device transmits GPS to the map in real time.
5. Either side can revoke sharing at any moment.

**What this is NOT:** a tool that scrapes, spoofs, or extracts a person's location from a phone number without consent and without their own device transmitting it. The platform **never** fabricates coordinates and **never** bypasses OS permissions, carrier security, or user consent. When a device is offline we show the last known location clearly marked as historical.

---

## Monorepo layout

```
loc-tracker/
├── web/              Next.js 15 web app (dashboard + landing)
├── mobile/           Expo React Native app (tracker client)
├── db/               PostgreSQL + PostGIS migrations and seed
├── docs/             Architecture, security, API, deployment
├── .github/          CI/CD workflows
└── README.md
```

Each sub-project is independently installable. See the per-folder README.

---

## Feature pillars

| Pillar | What it does |
|---|---|
| Phone-number discovery | E.164 validation, OTP identity verification, user lookup, invitation workflow |
| Live GPS tracking | WebSocket-driven map updates, accuracy radius, speed, heading, battery (opt-in) |
| Offline intelligence | Local buffering when offline, last-known-location replay, clear "historical" marking |
| Emergency SOS | One-tap panic, auto-dial of contacts, last-known share, timeline |
| Geofencing | Create home/office/custom boundaries, enter/exit alerts |
| Location history | Timeline, route replay, visited places, exportable reports, retention controls |
| Family groups | Shared circles with per-member permission |
| Admin | Audit log, abuse controls, consent ledger |

---

## Tech stack

- **Web**: Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, Mapbox GL JS, TanStack Query, Zustand
- **Mobile**: Expo (React Native), `expo-location` with background tracking, `expo-secure-store`, Mapbox React Native
- **Backend**: Next.js Route Handlers + a dedicated WebSocket gateway (Node + `ws`), Zod validation
- **Database**: PostgreSQL 16 with PostGIS 3.4, Redis for pub/sub and presence
- **Platform**: Supabase (Postgres + Auth + Realtime + Storage) with Row-Level Security
- **Notifications**: FCM (Android), APNs (iOS), SMS via Twilio
- **Maps**: Mapbox GL JS with vector tiles
- **Infra**: Vercel (web), Fly.io or Render (WS gateway + workers), Supabase (DB), GitHub Actions (CI)

---

## Getting started

```bash
# Prerequisites: Node 20+, pnpm 9+, Docker, Supabase CLI

# Web
cd web
cp .env.example .env.local
pnpm install
pnpm dev                       # http://localhost:3000

# Database (local dev)
cd db
supabase start                 # spins up Postgres + PostGIS + Studio
supabase db reset              # runs all migrations + seed

# Mobile
cd mobile
cp .env.example .env
pnpm install
pnpm start                     # Expo Dev Tools
```

See [`docs/SETUP.md`](docs/SETUP.md) for the complete setup, including Mapbox token, Twilio, FCM/APNs, and Supabase project creation.

---

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — system design, data flow, scalability
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat model, auth, RLS, data minimization
- [`docs/API.md`](docs/API.md) — REST + WebSocket contract
- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) — schema, PostGIS usage, indices
- [`docs/OFFLINE.md`](docs/OFFLINE.md) — how the four offline scenarios are handled
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — production deployment runbook

---

## Status

All eight build phases shipped. See `docs/DEPLOYMENT.md` for the production runbook.

- Phase 1 — Architecture, security, API, offline, setup docs ✓
- Phase 2 — Next.js 15 web, Tailwind, shadcn, landing page ✓
- Phase 3 — PostgreSQL + PostGIS schema, RLS, triggers, realtime ✓
- Phase 4 — Auth + phone OTP + rate-limited API routes ✓
- Phase 5 — Sharing lifecycle, location ingest, realtime hooks ✓
- Phase 6 — Dashboard shell, live Mapbox map, people/history/privacy/settings ✓
- Phase 7 — Geofencing + emergency SOS ✓
- Phase 8 — Mobile Expo app with background location + offline buffer, CI, deployment docs ✓

## License

Proprietary — all rights reserved.
