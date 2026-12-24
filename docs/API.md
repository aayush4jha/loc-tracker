# API Contract

All endpoints are under `/api/v1` on the web app (Next.js Route Handlers) unless noted. The real-time stream lives on a dedicated WebSocket gateway at `wss://ws.loc-tracker.app`.

Auth: every call except the public ones carries `Authorization: Bearer <access_jwt>`.

Errors follow the shape:
```json
{ "error": { "code": "UNAUTHORIZED", "message": "…", "requestId": "…" } }
```

---

## 1. Authentication

### `POST /api/v1/auth/register`
Public. Starts registration.
```jsonc
// body
{ "email": "alice@example.com", "password": "…", "displayName": "Alice" }
// 201
{ "userId": "uuid", "next": "verify_phone" }
```

### `POST /api/v1/auth/login`
Public.
```jsonc
{ "email": "alice@example.com", "password": "…" }
// 200
{ "accessToken": "…", "refreshToken": "…", "expiresIn": 3600 }
```

### `POST /api/v1/auth/otp/send`
Public (rate-limited by E.164). Sends SMS OTP.
```jsonc
{ "phone": "+919876543210", "purpose": "verify" | "login" }
// 202
{ "challengeId": "uuid", "expiresAt": "2026-12-24T12:05:00Z" }
```

### `POST /api/v1/auth/otp/verify`
```jsonc
{ "challengeId": "uuid", "code": "123456" }
// 200
{ "verified": true, "phoneNumberId": "uuid" }
```

### `POST /api/v1/auth/logout`
Revokes the current refresh token.

### `GET  /api/v1/auth/session`
Returns the current user + active devices.

---

## 2. Profile & devices

### `GET  /api/v1/me`
### `PATCH /api/v1/me`
### `POST /api/v1/devices` — register a device (token for FCM/APNs)
### `DELETE /api/v1/devices/:id` — revoke
### `GET  /api/v1/devices`

---

## 3. Discovery

### `POST /api/v1/discover`
Look up a user by verified phone number. Returns minimal profile only if the number is both verified and discoverable (user has not opted out).
```jsonc
{ "phone": "+919876543210" }
// 200 (found and discoverable)
{ "user": { "id": "uuid", "displayName": "Bob", "avatarUrl": "…" } }
// 404 (not registered or opted out of discovery)
{ "error": { "code": "NOT_FOUND" } }
```

Rate-limited to 30/day/user to prevent enumeration.

---

## 4. Sharing

### `POST /api/v1/share/requests`
Request to view someone's location.
```jsonc
{
  "granteePhone": "+919876543210",
  "scope": "live",                // live | last_known | history
  "expiresIn": 86400,             // seconds; null = indefinite (needs yearly renewal)
  "note": "Family trip tracker"
}
// 201
{ "requestId": "uuid", "status": "pending" }
```

### `GET  /api/v1/share/requests`
Inbox: requests where I am grantor.
```jsonc
// 200
{ "items": [ { "id": "uuid", "from": {...}, "scope":"live", "expiresIn": 86400, "note":"…", "createdAt":"…" } ] }
```

### `POST /api/v1/share/requests/:id/respond`
```jsonc
{ "decision": "accept" | "reject", "note": "optional" }
// 200
{ "permissionId": "uuid" | null, "status": "accepted" | "rejected" }
```

### `GET  /api/v1/share/permissions?direction=outgoing|incoming`
What I've granted or been granted.

### `DELETE /api/v1/share/permissions/:id`
Revoke a grant. Propagates to all active WS viewers within 1s.

---

## 5. Locations

### `POST /api/v1/locations`
Device publishes a fix. Idempotent on `(userId, capturedAt)`.
```jsonc
{
  "lat": 21.1702,
  "lng": 72.8311,
  "accuracyM": 8.5,
  "speedMps": 1.2,
  "headingDeg": 143,
  "altitudeM": 12.3,
  "batteryPct": 71,              // only if user opted in
  "isMocked": false,
  "capturedAt": "2026-12-24T11:02:03.123Z",
  "deviceId": "uuid"
}
// 202 — accepted; broadcast to viewers happens async
{ "accepted": true }
```

If the device is backfilling offline buffer:
```jsonc
{
  "batch": [
    { "lat": …, "lng": …, "capturedAt": "…", "accuracyM": … },
    …
  ]
}
```

### `GET  /api/v1/users/:id/location/current`
The latest live fix I'm authorized to see. 403 if no active permission.

### `GET  /api/v1/users/:id/location/history?from=…&to=…`
Only if I hold a `history`-scoped permission. Returns PostGIS points as GeoJSON FeatureCollection.

---

## 6. Geofences

### `POST /api/v1/geofences`
```jsonc
{
  "name": "Home",
  "shape": "circle" | "polygon",
  "center": { "lat": 21.17, "lng": 72.83 },   // circle only
  "radiusM": 200,                              // circle only
  "polygon": [ [lng,lat], … ],                 // polygon only, GeoJSON order
  "alertsEnabled": true,
  "memberIds": [ "uuid", … ]                   // users this applies to (must have sharing perm)
}
// 201 { "id": "uuid" }
```

### `GET  /api/v1/geofences`
### `DELETE /api/v1/geofences/:id`

### `GET  /api/v1/geofences/:id/events?from=…&to=…`
Enter/exit log.

---

## 7. Emergency

### `POST /api/v1/sos`
```jsonc
{
  "deviceId": "uuid",
  "lat": 21.1702, "lng": 72.8311,
  "message": "optional",
  "quietMode": false            // if true, do not play siren on contact's device
}
// 201
{ "eventId": "uuid", "contactsNotified": 4 }
```

### `GET  /api/v1/sos/events`
Timeline of my past events.

### `POST /api/v1/sos/events/:id/resolve`
Caller closes the event; audit-logged.

---

## 8. Notifications

### `GET  /api/v1/notifications`
### `POST /api/v1/notifications/read`

---

## 9. Admin (role=admin)

### `GET  /api/v1/admin/audit?userId=…&from=…&to=…`
### `POST /api/v1/admin/users/:id/suspend`
### `POST /api/v1/admin/users/:id/restore`

---

## 10. WebSocket

```
WSS wss://ws.loc-tracker.app/?token=<jwt>
```

### Client → server

```json
{ "type": "subscribe", "targetUserIds": ["uuid", "uuid"] }
{ "type": "unsubscribe", "targetUserIds": ["uuid"] }
{ "type": "ping" }
```

### Server → client

```json
{ "type": "location", "userId": "uuid", "lat": …, "lng": …, "accuracyM": …, "speedMps": …, "headingDeg": …, "capturedAt": "…" }
{ "type": "permission_revoked", "grantorId": "uuid" }
{ "type": "geofence_event", "geofenceId": "uuid", "userId": "uuid", "action": "enter" | "exit", "at": "…" }
{ "type": "sos", "eventId": "uuid", "userId": "uuid", "lat": …, "lng": …, "at": "…" }
{ "type": "pong" }
{ "type": "error", "code": "…", "message": "…" }
```

Heartbeats: client pings every 20s, server kills idle sockets at 60s.

Backfill: on reconnect, clients call `GET /api/v1/users/:id/location/current` to resync.

---

## 11. Versioning

- The path segment `/v1` is frozen once announced. Breaking changes go to `/v2`.
- Within a major version, new optional fields are backwards compatible.
- Deprecations ship with the `Sunset:` header at least 90 days before removal.
