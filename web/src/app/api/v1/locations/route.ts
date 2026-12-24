import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { rateLimit, withRateLimitHeaders } from "@/lib/rate-limit";

const fixSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().nonnegative().max(10_000).optional(),
  altitudeM: z.number().optional(),
  speedMps: z.number().nonnegative().max(500).optional(),
  headingDeg: z.number().min(0).lt(360).optional(),
  batteryPct: z.number().int().min(0).max(100).optional(),
  isMocked: z.boolean().optional().default(false),
  capturedAt: z.string().datetime(),
  source: z.enum(["device", "buffered", "relay"]).default("device"),
});

const bodySchema = z.union([
  fixSchema.extend({ deviceId: z.string().uuid().optional() }),
  z.object({
    batch: z.array(fixSchema).min(1).max(500),
    deviceId: z.string().uuid().optional(),
  }),
]);

type Fix = z.infer<typeof fixSchema>;

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const perMin = await rateLimit({ key: `loc:${user.id}:min`, limit: 120, windowMs: 60_000 });
  if (!perMin.allowed) return withRateLimitHeaders(fail("RATE_LIMITED", "Too many updates"), perMin, 120);

  const fixes: Fix[] = "batch" in body ? body.batch : [body];
  const deviceId = body.deviceId ?? null;
  const sb = await supabaseServer();

  let accepted = 0;
  for (const f of fixes) {
    const { error } = await sb.rpc("ingest_location", {
      p_user_id: user.id,
      p_device_id: deviceId,
      p_lat: f.lat,
      p_lng: f.lng,
      p_accuracy_m: f.accuracyM ?? null,
      p_speed_mps: f.speedMps ?? null,
      p_heading_deg: f.headingDeg ?? null,
      p_altitude_m: f.altitudeM ?? null,
      p_battery_pct: f.batteryPct ?? null,
      p_is_mocked: f.isMocked ?? false,
      p_source: f.source,
      p_captured_at: f.capturedAt,
    });
    if (!error) accepted++;
  }

  return ok({ accepted, total: fixes.length }, 202);
}
