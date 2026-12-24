import { supabaseServer } from "@/lib/supabase/server";
import { fail } from "@/lib/api";

export type SessionUser = {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
};

export async function requireUser(): Promise<SessionUser | Response> {
  const sb = await supabaseServer();
  const {
    data: { user },
    error,
  } = await sb.auth.getUser();

  if (error || !user) return fail("UNAUTHORIZED", "You must be signed in");

  const { data: profile } = await sb
    .from("users")
    .select("display_name, avatar_url")
    .eq("id", user.id)
    .single();

  return {
    id: user.id,
    email: user.email ?? null,
    displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Member",
    avatarUrl: profile?.avatar_url ?? null,
  };
}
