import { requireUser } from "@/server/auth";
import { ok } from "@/lib/api";

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  return ok({ user });
}
