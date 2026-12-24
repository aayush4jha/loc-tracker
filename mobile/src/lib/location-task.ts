import * as TaskManager from "expo-task-manager";
import * as Location from "expo-location";
import * as SQLite from "expo-sqlite";
import { supabase } from "./supabase";

export const LOCATION_TASK = "loc-tracker.background-location";

/** Local buffer so we never lose fixes while offline. */
const dbPromise = SQLite.openDatabaseAsync("loc-tracker.db");

async function ensureSchema() {
  const db = await dbPromise;
  await db.execAsync(`
    create table if not exists pending_fixes (
      id integer primary key autoincrement,
      lat real, lng real, accuracy_m real,
      speed_mps real, heading_deg real,
      battery_pct integer, is_mocked integer,
      captured_at text, source text default 'device'
    );
  `);
}

export async function bufferFix(fix: {
  lat: number;
  lng: number;
  accuracy_m: number | null;
  speed_mps: number | null;
  heading_deg: number | null;
  battery_pct: number | null;
  is_mocked: boolean;
  captured_at: string;
}) {
  await ensureSchema();
  const db = await dbPromise;
  await db.runAsync(
    `insert into pending_fixes (lat,lng,accuracy_m,speed_mps,heading_deg,battery_pct,is_mocked,captured_at)
     values (?,?,?,?,?,?,?,?)`,
    [
      fix.lat,
      fix.lng,
      fix.accuracy_m,
      fix.speed_mps,
      fix.heading_deg,
      fix.battery_pct,
      fix.is_mocked ? 1 : 0,
      fix.captured_at,
    ]
  );
}

export async function flushBuffer() {
  await ensureSchema();
  const db = await dbPromise;
  const rows = await db.getAllAsync<any>(`select * from pending_fixes order by id asc limit 500`);
  if (rows.length === 0) return 0;

  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return 0;

  const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/v1/locations`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${session.session.access_token}`,
    },
    body: JSON.stringify({
      batch: rows.map((r) => ({
        lat: r.lat,
        lng: r.lng,
        accuracyM: r.accuracy_m,
        speedMps: r.speed_mps,
        headingDeg: r.heading_deg,
        batteryPct: r.battery_pct,
        isMocked: !!r.is_mocked,
        capturedAt: r.captured_at,
        source: "buffered",
      })),
    }),
  });

  if (res.ok) {
    await db.runAsync(`delete from pending_fixes where id <= ?`, [rows[rows.length - 1].id]);
  }
  return rows.length;
}

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.warn("location task error", error);
    return;
  }
  const { locations } = (data as { locations: Location.LocationObject[] }) ?? { locations: [] };
  for (const loc of locations) {
    const fix = {
      lat: loc.coords.latitude,
      lng: loc.coords.longitude,
      accuracy_m: loc.coords.accuracy ?? null,
      speed_mps: loc.coords.speed ?? null,
      heading_deg: loc.coords.heading ?? null,
      battery_pct: null, // battery queried separately if user opted in
      is_mocked: (loc as any).mocked ?? false,
      captured_at: new Date(loc.timestamp).toISOString(),
    };
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) {
        await bufferFix(fix);
        continue;
      }
      const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/v1/locations`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${session.session.access_token}`,
        },
        body: JSON.stringify({
          lat: fix.lat,
          lng: fix.lng,
          accuracyM: fix.accuracy_m,
          speedMps: fix.speed_mps,
          headingDeg: fix.heading_deg,
          isMocked: fix.is_mocked,
          capturedAt: fix.captured_at,
          source: "device",
        }),
      });
      if (!res.ok) await bufferFix(fix);
    } catch {
      // offline: buffer and retry later
      await bufferFix(fix);
    }
  }
});

export async function startSharing() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") throw new Error("Foreground location denied");
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== "granted") throw new Error("Background location denied");

  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 5000,
    distanceInterval: 10,
    deferredUpdatesInterval: 10_000,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: "loc-tracker is sharing",
      notificationBody: "A persistent indicator because privacy matters.",
      notificationColor: "#38bdf8",
    },
  });
}

export async function stopSharing() {
  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK);
  if (started) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
}
