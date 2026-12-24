# Offline Intelligence

The brief called out four offline scenarios. Here is exactly how each is handled on device, on the wire, and on screen.

---

## Scenario 1 — Internet disabled, GPS enabled

**Device:**
- GPS fixes continue; each is written to a local SQLite table `pending_fixes(id, lat, lng, accuracy_m, captured_at, speed_mps, heading_deg, is_mocked)`.
- Buffer capacity: 50,000 rows (≈3 days at 5-sec interval). Oldest rows are rolled off beyond that.
- When connectivity returns and the user has toggled "sync buffered fixes" (**default: off** — opt-in), the app drains the buffer via `POST /api/v1/locations` with the `batch` field.

**Server:**
- Accepts fixes with `capturedAt` older than `now()`; rejects anything more than 7 days old.
- Stores with `source = 'buffered'`; the WS gateway does **not** broadcast backfill batches as "live".
- Viewers see the buffered trail show up in history and on the map as a lighter trace labelled "catching up".

**UI (viewer side):**
- Dot shown greyed, with a halo and copy: "Last live update 12 min ago — offline, syncing…"
- The dot position does not move until live fixes resume. We never animate a stale dot.

---

## Scenario 2 — GPS disabled

**Device:**
- Location manager stops publishing.
- A single `status=gps_off` heartbeat is sent so the server knows this is the owner's explicit choice, not a crash.

**Server:**
- `current_locations.availability = 'gps_off'`, `current_locations.updated_at = now()`.
- No new rows in `location_records`. No synthetic points.

**UI:**
- Dot greyed with a "GPS off" chip, last-fix time in the subtitle.
- No accuracy circle (there is no accuracy to show).
- Zoom to the last known point is offered; auto-follow is disabled.

Under no circumstances do we fill in from IP, cell towers we have no access to, or the viewer's own location. The map is honest or silent.

---

## Scenario 3 — Phone switched off

**Device:** nothing — it's off.

**Server:**
- The last `current_locations` row remains, but `updated_at` ages.
- Push-token `last_seen` ages; after 10 minutes without a heartbeat, `availability` flips to `stale`.

**UI:**
- Dot shown muted with a large banner over the detail pane:
  > "Not reachable. Last seen 2 hours ago at 21.17°N, 72.83°E."
- No accuracy circle. No motion. The map label reads "Historical location — not live".
- A button lets the viewer send a ping — the OS will deliver the push when the device next comes online.

---

## Scenario 4 — No internet, no cellular

Hardest case. We do not pretend a disconnected device can transmit.

**Device (optional, opt-in):**
- If the user has enabled **Nearby Relay** (off by default), the app broadcasts a signed envelope over BLE:
  ```
  {
    "user_id": "uuid",
    "captured_at": "2026-12-24T11:02:03.123Z",
    "lat": 21.1702, "lng": 72.8311, "accuracy_m": 9.1,
    "sig": "<ed25519 over the above, keyed by the user's device key>"
  }
  ```
- Any other loc-tracker install nearby that also opted in picks up the envelope, verifies the signature against the sender's published device public key, and forwards it whenever *it* has internet.

**Server:**
- Accepts forwarded envelopes only if the signature verifies and `captured_at` is within the 7-day window.
- Forwarder is recorded in `location_records.relay_device_id` for audit — never shown to the sender or any viewer.

**UI (sender):**
- A badge on the home screen: "Nearby Relay on — your position may travel via a bystander's device if you lose signal." Tapping it explains the signed-envelope guarantee and the one-tap kill switch.

**UI (viewer):**
- Dot labeled "via nearby relay" with the delay annotated. Never shown as "live".

Nearby Relay is privacy-preserving by construction: the forwarder cannot read the payload meaningfully (it is cleartext but tagged with the sender's `user_id`, and no additional metadata is attached by the forwarder). It is, however, a legitimate privacy consideration, so it ships off by default and must be explicitly turned on each time it's used for the first month.

---

## What we never do

- Infer location from IP beyond country-level (for i18n / compliance only).
- Use WiFi SSID databases or cell-tower triangulation databases without first-party rights.
- Present last-known as live.
- Animate a stale dot to suggest motion.
- Hide a share from the sharer — a persistent indicator is always visible while any share is active.
