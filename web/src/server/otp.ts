// SMS OTP via Twilio Verify. In dev (no credentials) we fall back to a local
// "logger" mode that writes codes to stdout for QA.

import twilio from "twilio";
import { env } from "@/lib/env";

type SendResult =
  | { ok: true; channel: "sms"; mode: "twilio" | "dev"; devCode?: string }
  | { ok: false; error: string };

type VerifyResult = { ok: true } | { ok: false; error: string };

function hasTwilio(): boolean {
  return (
    !!process.env.TWILIO_ACCOUNT_SID &&
    !!process.env.TWILIO_AUTH_TOKEN &&
    !!process.env.TWILIO_VERIFY_SERVICE_SID
  );
}

export async function sendOtp(phoneE164: string): Promise<SendResult> {
  if (!hasTwilio()) {
    // Dev mode: generate and log a fixed code so devs can test the full flow.
    const code = env.isDev ? "000000" : Math.floor(100000 + Math.random() * 900000).toString();
    console.warn(`[otp:dev] code for ${phoneE164} = ${code} (Twilio Verify not configured)`);
    return { ok: true, channel: "sms", mode: "dev", devCode: code };
  }
  try {
    const client = twilio(env.server.twilioSid, env.server.twilioToken);
    await client.verify.v2
      .services(env.server.twilioVerifySid)
      .verifications.create({ to: phoneE164, channel: "sms" });
    return { ok: true, channel: "sms", mode: "twilio" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function verifyOtp(phoneE164: string, code: string): Promise<VerifyResult> {
  if (!hasTwilio()) {
    if (code === "000000") return { ok: true };
    return { ok: false, error: "Invalid code (dev mode)" };
  }
  try {
    const client = twilio(env.server.twilioSid, env.server.twilioToken);
    const check = await client.verify.v2
      .services(env.server.twilioVerifySid)
      .verificationChecks.create({ to: phoneE164, code });

    if (check.status === "approved") return { ok: true };
    return { ok: false, error: "Invalid or expired code" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
