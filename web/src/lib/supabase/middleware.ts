import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";

export async function updateSession(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(env.public.supabaseUrl, env.public.supabaseAnonKey, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of toSet) res.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = req.nextUrl.pathname;
  const isAuthRoute = path.startsWith("/sign-in") || path.startsWith("/sign-up") || path.startsWith("/verify");
  const isPublic =
    path === "/" ||
    path.startsWith("/docs") ||
    path.startsWith("/privacy") ||
    path.startsWith("/terms") ||
    path.startsWith("/security") ||
    path.startsWith("/_next") ||
    path.startsWith("/api/health");

  if (!user && !isAuthRoute && !isPublic) {
    const url = req.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  if (user && isAuthRoute) {
    const url = req.nextUrl.clone();
    url.pathname = "/dashboard/map";
    return NextResponse.redirect(url);
  }

  return res;
}
