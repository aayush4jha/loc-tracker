import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

const circleSchema = z.object({
  name: z.string().min(1).max(60),
  shape: z.literal("circle"),
  center: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  radiusM: z.number().positive().max(100_000),
  alertsEnabled: z.boolean().default(true),
  memberIds: z.array(z.string().uuid()).default([]),
});

const polygonSchema = z.object({
  name: z.string().min(1).max(60),
  shape: z.literal("polygon"),
  polygon: z.array(z.tuple([z.number(), z.number()])).min(4),   // closed ring: [lng,lat] with first == last
  alertsEnabled: z.boolean().default(true),
  memberIds: z.array(z.string().uuid()).default([]),
});

const bodySchema = z.discriminatedUnion("shape", [circleSchema, polygonSchema]);

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("geofences")
    .select("*")
    .eq("owner_id", user.id);

  if (error) return fail("INTERNAL", error.message);
  return ok({ geofences: data ?? [] });
}

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const sb = await supabaseServer();

  const insert: Record<string, unknown> = {
    owner_id: user.id,
    name: body.name,
    shape: body.shape,
    alerts_enabled: body.alertsEnabled,
  };

  if (body.shape === "circle") {
    insert.center = `SRID=4326;POINT(${body.center.lng} ${body.center.lat})`;
    insert.radius_m = body.radiusM;
  } else {
    const ring = body.polygon.map(([lng, lat]) => `${lng} ${lat}`).join(",");
    insert.area = `SRID=4326;POLYGON((${ring}))`;
  }

  const { data: fence, error } = await sb.from("geofences").insert(insert).select().single();
  if (error) return fail("INTERNAL", error.message);

  if (body.memberIds.length > 0) {
    const rows = body.memberIds.map((user_id) => ({ geofence_id: fence.id, user_id }));
    const { error: memErr } = await sb.from("geofence_members").insert(rows);
    if (memErr) return fail("INTERNAL", memErr.message);
  }

  return ok({ geofence: fence }, 201);
}
