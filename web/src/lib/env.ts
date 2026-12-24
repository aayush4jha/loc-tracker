// Environment access. Any required variable is read through here so we can
// fail fast at boot in production and explain what's missing.

function required(name: string, hint?: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}${hint ? ` — ${hint}` : ""}`);
  return v;
}

function optional(name: string): string | undefined {
  return process.env[name] || undefined;
}

export const env = {
  // Public — safe to inline in client bundles
  public: {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "",
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    wsUrl: process.env.NEXT_PUBLIC_WS_URL ?? "",
  },
  // Server — never shipped to client
  server: {
    get supabaseServiceKey() { return required("SUPABASE_SERVICE_ROLE_KEY"); },
    get twilioSid() { return required("TWILIO_ACCOUNT_SID"); },
    get twilioToken() { return required("TWILIO_AUTH_TOKEN"); },
    get twilioVerifySid() { return required("TWILIO_VERIFY_SERVICE_SID"); },
    sessionSecret: optional("SESSION_COOKIE_SECRET"),
    redisUrl: optional("REDIS_URL"),
  },
  isDev: process.env.NODE_ENV !== "production",
};
