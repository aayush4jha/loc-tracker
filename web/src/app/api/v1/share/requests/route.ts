import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer, supabaseService } from "@/lib/supabase/server";
import { validateE164 } from "@/lib/phone";

const createSchema = z.object({
  granteePhone: z.string().optional(),      // either phone or userId
  granteeUserId: z.string().uuid().optional(),
  scope: z.enum(["live", "last_known", "history"]).default("live"),
  expiresInSeconds: z.number().int().positive().max(365 * 24 * 3600).nullable().default(86400),
  note: z.string().max(280).optional(),
}).refine(
  (v) => v.granteePhone || v.granteeUserId,
  "Either granteePhone or granteeUserId is required"
);

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, createSchema);
  if (body instanceof Response) return body;

  const svc = supabaseService();

  let grantorId = body.granteeUserId ?? null;
  if (!grantorId && body.granteePhone) {
    const v = validateE164(body.granteePhone);
    if (!v.ok) return fail("VALIDATION", "Invalid phone number");
    const { data } = await svc
      .from("verified_phone_numbers")
      .select("user_id")
      .eq("phone_e164", v.e164)
      .maybeSingle();
    if (!data) return fail("NOT_FOUND", "No account for that number");
    grantorId = data.user_id;
  }
  if (!grantorId) return fail("VALIDATION", "Could not resolve grantor");
  if (grantorId === user.id) return fail("VALIDATION", "You can't request your own location");

  const sb = await supabaseServer();
  const { data: created, error } = await sb
    .from("sharing_requests")
    .insert({
      requester_id: user.id,
      grantor_id: grantorId,
      scope: body.scope,
      expires_in_s: body.expiresInSeconds ?? null,
      note: body.note ?? null,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") return fail("CONFLICT", "You already have a pending request to this user");
    return fail("INTERNAL", error.message);
  }

  return ok({ request: created }, 201);
}

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const sb = await supabaseServer();
  const { data: incoming } = await sb
    .from("sharing_requests")
    .select("*, requester:users!sharing_requests_requester_id_fkey(id,display_name,avatar_url)")
    .eq("grantor_id", user.id)
    .order("created_at", { ascending: false });

  const { data: outgoing } = await sb
    .from("sharing_requests")
    .select("*, grantor:users!sharing_requests_grantor_id_fkey(id,display_name,avatar_url)")
    .eq("requester_id", user.id)
    .order("created_at", { ascending: false });

  return ok({ incoming: incoming ?? [], outgoing: outgoing ?? [] });
}
