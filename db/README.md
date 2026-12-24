# db

PostgreSQL 16 + PostGIS 3.4, run via Supabase CLI for local dev.

```bash
supabase start           # Postgres :54322, Studio :54323
supabase db reset        # applies every migration in order + seed.sql
```

Migrations are numbered and ordered; later ones depend on earlier ones. They are idempotent-safe (`create ... if not exists`) where feasible.

Layout:

```
db/
├── migrations/
│   ├── 001_extensions_and_types.sql
│   ├── 002_users_and_phones.sql
│   ├── 003_devices.sql
│   ├── 004_locations.sql
│   ├── 005_sharing.sql
│   ├── 006_geofences.sql
│   ├── 007_emergency.sql
│   ├── 008_notifications_and_audit.sql
│   ├── 009_rls_policies.sql
│   ├── 010_triggers_and_views.sql
│   └── 011_realtime.sql
├── seed.sql
└── supabase/
    └── config.toml
```

Row-Level Security is on for every table with user-scoped data. The service role is used only server-side, through the Next.js API routes, which still apply explicit consent checks on top of RLS.
