import { supabaseServer } from "@/lib/supabase/server";
import { PeopleClient } from "./people-client";

export const dynamic = "force-dynamic";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ phone?: string }> }) {
  const sp = await searchParams;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();

  const [{ data: outgoing }, { data: incoming }] = await Promise.all([
    sb
      .from("sharing_permissions")
      .select("*, grantee:users!sharing_permissions_grantee_id_fkey(id,display_name,avatar_url)")
      .eq("grantor_id", user?.id ?? "")
      .is("revoked_at", null),
    sb
      .from("sharing_permissions")
      .select("*, grantor:users!sharing_permissions_grantor_id_fkey(id,display_name,avatar_url)")
      .eq("grantee_id", user?.id ?? "")
      .is("revoked_at", null),
  ]);

  return (
    <PeopleClient
      selfId={user?.id ?? null}
      initialPhone={sp.phone ?? ""}
      outgoing={(outgoing as any[]) ?? []}
      incoming={(incoming as any[]) ?? []}
    />
  );
}
