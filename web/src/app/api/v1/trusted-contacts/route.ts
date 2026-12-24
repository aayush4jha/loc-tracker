import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { validateE164 } from "@/lib/phone";

const bodySchema = z.object({
  displayName: z.string().min(1).max(60),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  priority: z.number().int().min(1).max(5).default(1),
  sosNotify: z.boolean().default(true),
});

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const sb = await supabaseServer();
  const { data } = await sb
    .from("trusted_contacts")
    .select("*, contact_user:users(id,display_name,avatar_url)")
    .eq("owner_id", user.id)
    .order("priority", { ascending: true });
  return ok({ contacts: data ?? [] });
}

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  let e164: string | null = null;
  let contact_user_id: string | null = null;
  if (body.phone) {
    const v = validateE164(body.phone);
    if (!v.ok) return fail("VALIDATION", "Invalid phone number");
    e164 = v.e164;

    const sb = await supabaseServer();
    const { data: match } = await sb
      .from("verified_phone_numbers")
      .select("user_id")
      .eq("phone_e164", e164)
      .maybeSingle();
    if (match) contact_user_id = match.user_id;
  }

  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("trusted_contacts")
    .insert({
      owner_id: user.id,
      display_name: body.displayName,
      phone_e164: e164,
      email: body.email ?? null,
      contact_user_id,
      priority: body.priority,
      sos_notify: body.sosNotify,
    })
    .select()
    .single();
  if (error) return fail("INTERNAL", error.message);
  return ok({ contact: data }, 201);
}
