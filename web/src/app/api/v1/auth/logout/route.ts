import { NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { ok } from "@/lib/api";

export async function POST(_req: NextRequest) {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  return ok({ loggedOut: true });
}
