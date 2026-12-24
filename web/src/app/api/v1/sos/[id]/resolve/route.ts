import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

const bodySchema = z.object({
  notes: z.string().max(1000).optional(),
  falseAlarm: z.boolean().default(false),
});

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("emergency_events")
    .update({
      status: body.falseAlarm ? "false_alarm" : "resolved",
      resolved_by: user.id,
      resolved_at: new Date().toISOString(),
      resolved_notes: body.notes ?? null,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) return fail("INTERNAL", error.message);
  return ok({ event: data });
}
