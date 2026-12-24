import { supabaseServer } from "@/lib/supabase/server";
import { SOSClient } from "./sos-client";

export const dynamic = "force-dynamic";

export default async function SOSPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const [{ data: contacts }, { data: events }] = await Promise.all([
    sb.from("trusted_contacts").select("*").eq("owner_id", user.id).order("priority", { ascending: true }),
    sb.from("emergency_events").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10),
  ]);

  return <SOSClient contacts={(contacts as any) ?? []} events={(events as any) ?? []} />;
}
