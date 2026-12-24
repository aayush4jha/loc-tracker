import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

const bodySchema = z.object({
  decision: z.enum(["accept", "reject"]),
  note: z.string().max(280).optional(),
});

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const { id } = await ctx.params;
  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const sb = await supabaseServer();

  // Fetch first so we can return a crisp 404/403.
  const { data: reqRow, error: fetchErr } = await sb
    .from("sharing_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) return fail("INTERNAL", fetchErr.message);
  if (!reqRow) return fail("NOT_FOUND", "Request not found");
  if (reqRow.grantor_id !== user.id) return fail("FORBIDDEN", "Only the recipient can respond");
  if (reqRow.status !== "pending") return fail("CONFLICT", `Already ${reqRow.status}`);

  const newStatus = body.decision === "accept" ? "accepted" : "rejected";

  const { data: updated, error } = await sb
    .from("sharing_requests")
    .update({ status: newStatus })
    .eq("id", id)
    .select()
    .single();

  if (error) return fail("INTERNAL", error.message);

  let permission = null;
  if (newStatus === "accepted") {
    // The DB trigger (on_sharing_request_accepted) has already inserted the permission.
    const { data } = await sb
      .from("sharing_permissions")
      .select("*")
      .eq("grantor_id", user.id)
      .eq("grantee_id", reqRow.requester_id)
      .eq("scope", reqRow.scope)
      .is("revoked_at", null)
      .maybeSingle();
    permission = data;
  }

  return ok({ request: updated, permission });
}
