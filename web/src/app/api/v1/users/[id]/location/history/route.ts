import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

const querySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  limit: z.coerce.number().int().min(1).max(5000).default(1000),
});

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const url = new URL(req.url);
  const q = querySchema.safeParse({
    from: url.searchParams.get("from"),
    to: url.searchParams.get("to"),
    limit: url.searchParams.get("limit") ?? undefined,
  });
  if (!q.success) return fail("VALIDATION", "Invalid query", { extra: q.error.flatten() });

  const sb = await supabaseServer();

  // RLS enforces history-scope permission; if the viewer isn't the owner and has no scope=history permission, result is empty.
  const { data, error } = await sb
    .from("v_location_records_xy")
    .select("id, captured_at, lat, lng, accuracy_m, speed_mps, heading_deg, battery_pct")
    .eq("user_id", id)
    .gte("captured_at", q.data.from)
    .lte("captured_at", q.data.to)
    .order("captured_at", { ascending: true })
    .limit(q.data.limit);

  if (error) return fail("INTERNAL", error.message);
  return ok({ points: data ?? [], count: data?.length ?? 0, viewer: user.id });
}
