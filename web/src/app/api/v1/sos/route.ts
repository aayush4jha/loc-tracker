import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

const bodySchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  accuracyM: z.number().nonnegative().max(10_000).optional(),
  message: z.string().max(500).optional(),
  deviceId: z.string().uuid().optional(),
  quietMode: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const sb = await supabaseServer();

  const insert: Record<string, unknown> = {
    user_id: user.id,
    device_id: body.deviceId ?? null,
    message: body.message ?? null,
    quiet_mode: body.quietMode,
    accuracy_m: body.accuracyM ?? null,
  };
  if (body.lat != null && body.lng != null) {
    insert.position = `SRID=4326;POINT(${body.lng} ${body.lat})`;
  }

  const { data: event, error } = await sb
    .from("emergency_events")
    .insert(insert)
    .select()
    .single();
  if (error) return fail("INTERNAL", error.message);

  // Fan out to trusted contacts marked for SOS.
  const { data: contacts } = await sb
    .from("trusted_contacts")
    .select("*")
    .eq("owner_id", user.id)
    .eq("sos_notify", true)
    .order("priority", { ascending: true });

  let fanOut = 0;
  for (const c of contacts ?? []) {
    await sb.from("emergency_notifications").insert({
      event_id: event.id,
      contact_id: c.id,
      channel: c.contact_user_id ? "push" : c.phone_e164 ? "sms" : "email",
      sent_at: new Date().toISOString(),
    });
    fanOut++;
    // Actual push/sms dispatch is handled by a worker reading this log.
  }

  return ok({ eventId: event.id, contactsNotified: fanOut }, 201);
}

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const sb = await supabaseServer();
  const { data } = await sb
    .from("emergency_events")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(25);
  return ok({ events: data ?? [] });
}
