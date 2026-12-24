import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { requireUser } from "@/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

const directionSchema = z.enum(["outgoing", "incoming", "both"]);

export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const dir = directionSchema.safeParse(
    new URL(req.url).searchParams.get("direction") ?? "both"
  );
  if (!dir.success) return fail("VALIDATION", "Invalid direction");

  const sb = await supabaseServer();

  const outgoing = dir.data === "outgoing" || dir.data === "both"
    ? await sb
        .from("sharing_permissions")
        .select("*, grantee:users!sharing_permissions_grantee_id_fkey(id,display_name,avatar_url)")
        .eq("grantor_id", user.id)
        .is("revoked_at", null)
    : { data: null };

  const incoming = dir.data === "incoming" || dir.data === "both"
    ? await sb
        .from("sharing_permissions")
        .select("*, grantor:users!sharing_permissions_grantor_id_fkey(id,display_name,avatar_url)")
        .eq("grantee_id", user.id)
        .is("revoked_at", null)
    : { data: null };

  return ok({
    outgoing: outgoing.data ?? [],
    incoming: incoming.data ?? [],
  });
}
