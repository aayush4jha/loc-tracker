import { NextRequest } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { fail, ok, parseBody } from "@/lib/api";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(200),
  displayName: z.string().min(1).max(60),
});

export async function POST(req: NextRequest) {
  const body = await parseBody(req, bodySchema);
  if (body instanceof Response) return body;

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signUp({
    email: body.email,
    password: body.password,
    options: { data: { display_name: body.displayName } },
  });

  if (error) return fail("CONFLICT", error.message);
  return ok({ userId: data.user?.id, next: "verify_phone" }, 201);
}
