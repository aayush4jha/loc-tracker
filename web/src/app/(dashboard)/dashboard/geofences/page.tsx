import { supabaseServer } from "@/lib/supabase/server";
import { GeofencesClient } from "./geofences-client";

export const dynamic = "force-dynamic";

export default async function GeofencesPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const { data: fences } = await sb.from("geofences").select("*").eq("owner_id", user.id);

  return <GeofencesClient initial={(fences as any[]) ?? []} />;
}
