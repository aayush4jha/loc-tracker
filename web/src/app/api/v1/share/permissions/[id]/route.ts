import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

/** Revoke a sharing permission. Either side may revoke. */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;
  const { id } = await ctx.params;

  const sb = await supabaseServer();
  const { data: row } = await sb
    .from("sharing_permissions")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!row) return fail("NOT_FOUND", "Permission not found");
  if (row.grantor_id !== user.id && row.grantee_id !== user.id)
    return fail("FORBIDDEN", "Not your permission to revoke");
  if (row.revoked_at) return ok({ revoked: true, alreadyRevoked: true });

  const { error } = await sb
    .from("sharing_permissions")
    .update({ revoked_at: new Date().toISOString(), revoked_by: user.id })
    .eq("id", id);

  if (error) return fail("INTERNAL", error.message);
  return ok({ revoked: true });
}
