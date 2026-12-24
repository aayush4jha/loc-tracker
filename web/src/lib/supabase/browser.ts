import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

let cached: ReturnType<typeof createBrowserClient> | null = null;

export function supabaseBrowser() {
  if (cached) return cached;
  cached = createBrowserClient(env.public.supabaseUrl, env.public.supabaseAnonKey);
  return cached;
}
