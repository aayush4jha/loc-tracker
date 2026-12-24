import { parsePhoneNumberFromString, isValidPhoneNumber, type CountryCode } from "libphonenumber-js";

export type PhoneValidation =
  | { ok: true; e164: string; country: CountryCode }
  | { ok: false; reason: "empty" | "invalid" | "cant_format" };

export function validateE164(input: string, defaultCountry?: CountryCode): PhoneValidation {
  const trimmed = (input ?? "").trim();
  if (!trimmed) return { ok: false, reason: "empty" };

  const parsed = parsePhoneNumberFromString(trimmed, defaultCountry);
  if (!parsed) return { ok: false, reason: "invalid" };

  if (!isValidPhoneNumber(parsed.number, parsed.country ?? defaultCountry)) {
    return { ok: false, reason: "invalid" };
  }

  const e164 = parsed.number;
  if (!e164 || !/^\+[1-9]\d{6,14}$/.test(e164)) return { ok: false, reason: "cant_format" };

  return { ok: true, e164, country: parsed.country ?? defaultCountry ?? "US" };
}

export function maskE164(e164: string): string {
  // Hide the middle digits for display, e.g. +91 ••• ••43210
  const digits = e164.replace(/^\+/, "");
  if (digits.length <= 4) return `+${digits}`;
  const tail = digits.slice(-4);
  const cc = digits.slice(0, digits.length - 10);
  return `+${cc} ••• ••${tail}`;
}
