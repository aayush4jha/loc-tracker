import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
  const to = url.searchParams.get("to") ?? new Date().toISOString();

  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("geofence_events")
    .select("id, kind, at, user:users(id, display_name, avatar_url)")
    .eq("geofence_id", id)
    .gte("at", from)
    .lte("at", to)
    .order("at", { ascending: false });

  if (error) return fail("INTERNAL", error.message);
  return ok({ events: data ?? [], viewer: user.id });
}
