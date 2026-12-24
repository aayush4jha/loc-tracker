import { supabaseServer } from "@/lib/supabase/server";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const { data: profile } = await sb.from("users").select("*").eq("id", user.id).single();
  const { data: phones } = await sb.from("verified_phone_numbers").select("*").eq("user_id", user.id);

  return <SettingsClient profile={profile!} phones={phones ?? []} email={user.email ?? ""} />;
}
