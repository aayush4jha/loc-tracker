import { supabaseServer } from "@/lib/supabase/server";
import { RequestsClient } from "./requests-client";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const [{ data: incoming }, { data: outgoing }] = await Promise.all([
    sb
      .from("sharing_requests")
      .select("*, requester:users!sharing_requests_requester_id_fkey(id,display_name,avatar_url)")
      .eq("grantor_id", user.id)
      .order("created_at", { ascending: false }),
    sb
      .from("sharing_requests")
      .select("*, grantor:users!sharing_requests_grantor_id_fkey(id,display_name,avatar_url)")
      .eq("requester_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  return <RequestsClient incoming={(incoming as any) ?? []} outgoing={(outgoing as any) ?? []} />;
}
