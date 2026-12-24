// Small helpers to keep every Route Handler consistent.

import { NextResponse } from "next/server";
import { ZodError, type ZodSchema } from "zod";

export type ApiError =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "INTERNAL";

const statusFor: Record<ApiError, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 400,
  RATE_LIMITED: 429,
  CONFLICT: 409,
  INTERNAL: 500,
};

export function fail(code: ApiError, message: string, init?: { requestId?: string; extra?: unknown }) {
  return NextResponse.json(
    { error: { code, message, requestId: init?.requestId ?? newRequestId(), extra: init?.extra } },
    { status: statusFor[code] }
  );
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function newRequestId(): string {
  return crypto.randomUUID();
}

export async function parseBody<T>(req: Request, schema: ZodSchema<T>): Promise<T | Response> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail("VALIDATION", "Body must be JSON");
  }
  try {
    return schema.parse(json);
  } catch (e) {
    if (e instanceof ZodError) {
      return fail("VALIDATION", "Body failed validation", { extra: e.flatten() });
    }
    return fail("VALIDATION", "Body failed validation");
  }
}

export function clientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip");
}
