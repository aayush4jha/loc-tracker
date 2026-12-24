import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody, clientIp } from "@/lib/api";
import { validateE164 } from "@/lib/phone";
import { requireUser } from "@/server/auth";
import { supabaseService } from "@/lib/supabase/server";
import { rateLimit, withRateLimitHeaders } from "@/lib/rate-limit";

const bodySchema = z.object({ phone: z.string().min(5) });

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const v = validateE164(body.phone);
  if (!v.ok) return fail("VALIDATION", "Invalid phone number");

  const ip = clientIp(req) ?? "unknown";
  const hit = await rateLimit({
    key: `discover:${user.id}:day`,
    limit: 30,
    windowMs: 24 * 3600_000,
  });
  if (!hit.allowed) {
    return withRateLimitHeaders(fail("RATE_LIMITED", "Daily discovery limit reached"), hit, 30);
  }

  // Service client — we need to peek across users, but we return only the minimum.
  const svc = supabaseService();

  const { data: match } = await svc
    .from("verified_phone_numbers")
    .select("user_id")
    .eq("phone_e164", v.e164)
    .maybeSingle();

  if (!match) return fail("NOT_FOUND", "No account found for that number");

  const { data: profile } = await svc
    .from("users")
    .select("id, display_name, avatar_url, settings, deleted_at")
    .eq("id", match.user_id)
    .single();

  if (!profile || profile.deleted_at) return fail("NOT_FOUND", "No account found for that number");

  const discoverable = Boolean((profile.settings as { discoverable_by_phone?: boolean })?.discoverable_by_phone ?? true);
  if (!discoverable) return fail("NOT_FOUND", "No account found for that number");

  // Audit the lookup for abuse review.
  await svc.rpc("audit", {
    p_action: "share_request",
    p_target_table: "users",
    p_target_id: profile.id,
    p_before: null,
    p_after: { discovered_by: user.id, via: "phone" },
    p_ip: ip,
    p_ua: req.headers.get("user-agent"),
    p_request_id: null,
  });

  return ok({
    user: {
      id: profile.id,
      displayName: profile.display_name,
      avatarUrl: profile.avatar_url,
    },
  });
}
