# @loc-tracker/mobile

Expo React Native app. Runs the actual device that publishes GPS to the web dashboard.

```bash
pnpm install
cp .env.example .env    # fill in Supabase + web API URL
pnpm start              # press i (iOS Sim) or a (Android Emu) or scan with Expo Go
```

## What it does

- Signs in to the same Supabase project as the web app.
- Asks for foreground and background location permission (both opt-in, both revocable).
- Starts a foreground service / background task that publishes a fix every ~5 seconds while sharing is on. A persistent notification stays up on Android; iOS shows the status-bar indicator.
- Buffers fixes in a local SQLite DB (`pending_fixes`) when the device has no internet, and flushes them on reconnect as `source: "buffered"` — the server stores them but never fans them out as live.
- Never publishes anything without the user's explicit "Start sharing" tap.

## Layout

```
app/
  _layout.tsx        Expo Router root; registers the background task
  index.tsx          Home screen
  sign-in.tsx
  share.tsx          Start/stop sharing + flush buffer
src/
  lib/
    supabase.ts
    location-task.ts  TaskManager definition + SQLite buffer + flush
```

## Permissions

- iOS: `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription`, `UIBackgroundModes: [location, fetch]`
- Android: `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`

See `app.json`.

## What this app does NOT do

- It never records audio or takes photos.
- It never reads your contacts, SMS, call log, or other apps' data.
- It never publishes location without a user-visible "Share is on" indicator.
- It never uses carrier APIs or SIM metadata.
