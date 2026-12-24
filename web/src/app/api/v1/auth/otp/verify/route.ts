import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody, clientIp } from "@/lib/api";
import { validateE164 } from "@/lib/phone";
import { verifyOtp } from "@/server/otp";
import { supabaseService } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth";
import { rateLimit, withRateLimitHeaders } from "@/lib/rate-limit";

const bodySchema = z.object({
  phone: z.string().min(5),
  code: z.string().regex(/^\d{4,8}$/),
});

export async function POST(req: NextRequest) {
  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const v = validateE164(body.phone);
  if (!v.ok) return fail("VALIDATION", "Invalid phone number");

  const ip = clientIp(req) ?? "unknown";
  const hit = await rateLimit({ key: `otp:verify:${v.e164}`, limit: 10, windowMs: 3600_000 });
  if (!hit.allowed) return withRateLimitHeaders(fail("RATE_LIMITED", "Too many attempts"), hit, 10);

  const check = await verifyOtp(v.e164, body.code);
  if (!check.ok) return fail("UNAUTHORIZED", check.error);

  // If the caller is logged in, bind this verified number to them.
  const user = await requireUser();
  if (!(user instanceof Response)) {
    const svc = supabaseService();

    // Ensure uniqueness across the platform: a number may only belong to one user.
    const { data: existing } = await svc
      .from("verified_phone_numbers")
      .select("user_id")
      .eq("phone_e164", v.e164)
      .maybeSingle();

    if (existing && existing.user_id !== user.id) {
      return fail("CONFLICT", "This number is already verified by another account");
    }

    // Insert or no-op if already the user's.
    const { error } = await svc
      .from("verified_phone_numbers")
      .upsert(
        { user_id: user.id, phone_e164: v.e164, verification_method: "sms_otp" },
        { onConflict: "phone_e164" }
      );
    if (error) return fail("INTERNAL", error.message);

    await svc.rpc("audit", {
      p_action: "otp_verify",
      p_target_table: "verified_phone_numbers",
      p_target_id: null,
      p_before: null,
      p_after: { phone_e164: v.e164 },
      p_ip: ip,
      p_ua: req.headers.get("user-agent"),
      p_request_id: null,
    });

    return ok({ verified: true, phone: v.e164, boundToUser: user.id });
  }

  // Not signed in — a successful verify is a precondition to sign-up or login.
  return ok({ verified: true, phone: v.e164, boundToUser: null });
}
