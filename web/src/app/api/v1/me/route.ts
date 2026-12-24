import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const sb = await supabaseServer();
  const [{ data: profile }, { data: phones }] = await Promise.all([
    sb.from("users").select("*").eq("id", user.id).single(),
    sb.from("verified_phone_numbers").select("*").eq("user_id", user.id).order("verified_at", { ascending: false }),
  ]);

  return ok({ user: profile, phoneNumbers: phones ?? [] });
}

const patchSchema = z.object({
  displayName: z.string().min(1).max(60).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  settings: z.record(z.any()).optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, patchSchema);
  if (body instanceof Response) return body;

  const sb = await supabaseServer();
  const patch: Record<string, unknown> = {};
  if (body.displayName !== undefined) patch.display_name = body.displayName;
  if (body.avatarUrl !== undefined) patch.avatar_url = body.avatarUrl;
  if (body.settings !== undefined) patch.settings = body.settings;

  const { data, error } = await sb.from("users").update(patch).eq("id", user.id).select().single();
  if (error) return fail("INTERNAL", error.message);
  return ok({ user: data });
}
