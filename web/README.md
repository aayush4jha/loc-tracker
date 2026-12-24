# @loc-tracker/web

The Next.js 15 web app: marketing site, auth, and the dashboard.

```bash
pnpm install
cp .env.example .env.local      # fill in Supabase, Mapbox, Twilio keys
pnpm dev                        # http://localhost:3000
```

Structure:

```
src/
├── app/                    App Router routes
│   ├── (marketing)         landing, docs, pricing
│   ├── (auth)              sign-in, sign-up, otp
│   ├── (dashboard)         map, people, history, geofences, SOS
│   └── api/v1              REST route handlers
├── components/
│   ├── ui/                 shadcn/ui primitives
│   ├── marketing/          landing-page pieces
│   ├── map/                Mapbox wrappers, markers, popups
│   └── dashboard/          sidebar, headers, panes
├── lib/
│   ├── supabase/           server + browser clients
│   ├── phone.ts            E.164 helpers
│   ├── rate-limit.ts       Redis token bucket
│   └── utils.ts
└── server/
    ├── auth.ts             session + guards
    ├── sharing.ts          consent + revocation
    └── locations.ts        write + fan-out
```

See [`../docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) for how the pieces fit together.
