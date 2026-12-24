import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("v_current_locations_xy")
    .select("*")
    .eq("user_id", id)
    .maybeSingle();

  if (error) return fail("INTERNAL", error.message);
  if (!data) {
    // RLS will drop the row if the viewer has no permission; distinguish "forbidden" from "no fix yet".
    const { data: anyPerm } = await sb
      .from("sharing_permissions")
      .select("id")
      .eq("grantor_id", id)
      .eq("grantee_id", user.id)
      .is("revoked_at", null)
      .limit(1)
      .maybeSingle();
    if (!anyPerm) return fail("FORBIDDEN", "No active permission");
    return ok({ location: null, reason: "no_fix" });
  }

  return ok({ location: data });
}
