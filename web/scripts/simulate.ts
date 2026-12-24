/* eslint-disable no-console */
// Dev-only: push a synthetic track for a seeded user along a short loop.
// Usage: pnpm run demo:simulate -- --user=11111111-1111-1111-1111-111111111111

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SERVICE_KEY) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY in your env first.");
  process.exit(1);
}

const userId =
  process.argv.find((a) => a.startsWith("--user="))?.split("=")[1] ??
  "11111111-1111-1111-1111-111111111111";

const sb = createClient(SUPABASE_URL, SERVICE_KEY);

// A small loop around Surat.
const route: Array<[number, number]> = [
  [72.8311, 21.1702],
  [72.8325, 21.1715],
  [72.8340, 21.1730],
  [72.8355, 21.1740],
  [72.8370, 21.1735],
  [72.8380, 21.1720],
  [72.8370, 21.1705],
  [72.8350, 21.1695],
  [72.8330, 21.1697],
];

async function tick(i: number) {
  const [lng, lat] = route[i % route.length]!;
  const jitterLat = lat + (Math.random() - 0.5) * 0.0003;
  const jitterLng = lng + (Math.random() - 0.5) * 0.0003;
  const heading = (i * 37) % 360;

  const { error } = await sb.rpc("ingest_location", {
    p_user_id: userId,
    p_device_id: null,
    p_lat: jitterLat,
    p_lng: jitterLng,
    p_accuracy_m: 7 + Math.random() * 6,
    p_speed_mps: 1 + Math.random() * 2,
    p_heading_deg: heading,
    p_altitude_m: 12,
    p_battery_pct: Math.max(10, 85 - (i % 60)),
    p_is_mocked: false,
    p_source: "device",
    p_captured_at: new Date().toISOString(),
  });

  if (error) console.error(error.message);
  else console.log(`fix #${i}  ${jitterLat.toFixed(5)}, ${jitterLng.toFixed(5)}`);
}

(async () => {
  console.log(`Simulating fixes for ${userId} — Ctrl-C to stop.`);
  let i = 0;
  while (true) {
    await tick(i++);
    await new Promise((r) => setTimeout(r, 2000));
  }
})();
