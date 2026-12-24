import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/** Server-side Supabase bound to the user's session cookie. Enforces RLS. */
export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(env.public.supabaseUrl, env.public.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component that can't set cookies — ignore; middleware will refresh.
        }
      },
    },
  });
}

/** Service-role client. Bypasses RLS. Use only in trusted server code. */
export function supabaseService() {
  return createServerClient(env.public.supabaseUrl, env.server.supabaseServiceKey, {
    cookies: { getAll: () => [], setAll: () => {} },
  });
}
