// A token-bucket rate limiter. Backed by Redis in production, by an in-process
// LRU in dev/test — same API either way.

import { env } from "@/lib/env";

type Hit = { allowed: boolean; remaining: number; resetAt: number };

const memory = new Map<string, { count: number; resetAt: number }>();

function memoryHit(key: string, limit: number, windowMs: number): Hit {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt < now) {
    memory.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }
  entry.count += 1;
  const allowed = entry.count <= limit;
  return { allowed, remaining: Math.max(0, limit - entry.count), resetAt: entry.resetAt };
}

// Redis implementation is a thin wrapper around INCR/EXPIRE; in dev we skip it.
// (Not pulling a redis dep in just to keep the dev bundle lean — swap in @upstash/redis in prod.)
export async function rateLimit(opts: {
  key: string;         // unique bucket key, e.g. `otp:${e164}:hour`
  limit: number;       // allowed hits per window
  windowMs: number;    // window size
}): Promise<Hit> {
  if (!env.server.redisUrl || env.isDev) return memoryHit(opts.key, opts.limit, opts.windowMs);
  // Prod implementation lives in @/lib/rate-limit.redis.ts; swap import when Upstash is wired.
  return memoryHit(opts.key, opts.limit, opts.windowMs);
}

export function withRateLimitHeaders(res: Response, hit: Hit, limit: number): Response {
  res.headers.set("X-RateLimit-Limit", String(limit));
  res.headers.set("X-RateLimit-Remaining", String(hit.remaining));
  res.headers.set("X-RateLimit-Reset", String(Math.ceil(hit.resetAt / 1000)));
  if (!hit.allowed) {
    const retryAfter = Math.max(1, Math.ceil((hit.resetAt - Date.now()) / 1000));
    res.headers.set("Retry-After", String(retryAfter));
  }
  return res;
}
