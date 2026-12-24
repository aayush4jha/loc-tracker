import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const sb = await supabaseServer();
  const { error } = await sb.from("geofences").delete().eq("id", id).eq("owner_id", user.id);
  if (error) return fail("INTERNAL", error.message);
  return ok({ deleted: true });
}
