import { NextRequest } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { fail, ok, parseBody, clientIp } from "@/lib/api";
import { rateLimit, withRateLimitHeaders } from "@/lib/rate-limit";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const ip = clientIp(req) ?? "unknown";
  const hit = await rateLimit({ key: `login:${ip}`, limit: 10, windowMs: 15 * 60_000 });
  if (!hit.allowed) return withRateLimitHeaders(fail("RATE_LIMITED", "Too many attempts"), hit, 10);

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithPassword({
    email: body.email,
    password: body.password,
  });
  if (error || !data.session) return fail("UNAUTHORIZED", "Invalid email or password");

  return ok({
    accessToken: data.session.access_token,
    expiresIn: data.session.expires_in,
    userId: data.user.id,
  });
}
