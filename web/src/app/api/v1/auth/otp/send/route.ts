import { NextRequest } from "next/server";
import { z } from "zod";
import { fail, ok, parseBody, clientIp } from "@/lib/api";
import { validateE164 } from "@/lib/phone";
import { sendOtp } from "@/server/otp";
import { rateLimit, withRateLimitHeaders } from "@/lib/rate-limit";

const bodySchema = z.object({
  phone: z.string().min(5),
  purpose: z.enum(["verify", "login", "reauth"]).default("verify"),
});

export async function POST(req: NextRequest) {
  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const v = validateE164(body.phone);
  if (!v.ok) return fail("VALIDATION", "Invalid phone number");

  const ip = clientIp(req) ?? "unknown";

  // Two bucket keys so one abusive sender can't drain another user's budget.
  const perNumber = await rateLimit({ key: `otp:send:${v.e164}:hour`, limit: 5, windowMs: 3600_000 });
  if (!perNumber.allowed) return withRateLimitHeaders(fail("RATE_LIMITED", "Too many codes for this number"), perNumber, 5);

  const perIp = await rateLimit({ key: `otp:send:${ip}:hour`, limit: 20, windowMs: 3600_000 });
  if (!perIp.allowed) return withRateLimitHeaders(fail("RATE_LIMITED", "Too many codes from this network"), perIp, 20);

  const result = await sendOtp(v.e164);
  if (!result.ok) return fail("INTERNAL", `Could not send code: ${result.error}`);

  return ok({
    challengeId: crypto.randomUUID(),       // Twilio Verify is stateless; we return a correlation id for UX
    phone: v.e164,
    expiresInSeconds: 300,
    mode: result.mode,
    ...(result.mode === "dev" ? { devCode: result.devCode } : {}),
  }, 202);
}
