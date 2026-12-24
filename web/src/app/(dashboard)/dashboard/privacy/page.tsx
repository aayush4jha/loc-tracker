import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const [{ data: audit }, { data: perms }] = await Promise.all([
    sb.from("audit_logs").select("*").order("at", { ascending: false }).limit(20),
    sb.from("sharing_permissions")
      .select("*, grantor:users!sharing_permissions_grantor_id_fkey(id,display_name)")
      .eq("grantee_id", user.id)
      .is("revoked_at", null),
  ]);

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Privacy & access</h1>
        <p className="text-sm text-muted-foreground mt-1">Everything we do with location data, in your account.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>What you can see right now</CardTitle>
          <CardDescription>
            These are the active shares granting you access. Revoke any from the <Link className="underline" href="/dashboard/people">People</Link> page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {(perms ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">No one is sharing with you yet.</p>
          )}
          {(perms ?? []).map((p: any) => (
            <div key={p.id} className="flex items-center justify-between text-sm">
              <span>{p.grantor?.display_name}</span>
              <Badge variant="secondary">{p.scope}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your audit trail</CardTitle>
          <CardDescription>Last 20 privacy-touching events.</CardDescription>
        </CardHeader>
        <CardContent>
          {(audit ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet.</p>
          ) : (
            <div className="divide-y divide-border/40 text-sm">
              {(audit ?? []).map((a: any) => (
                <div key={a.id} className="py-2 flex items-center justify-between">
                  <span className="font-mono text-xs">{a.action}</span>
                  <span className="text-muted-foreground text-xs">
                    {a.target_table ?? "—"}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {new Date(a.at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
