"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X, Clock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatRelative } from "@/lib/utils";
import type { SharingRequest } from "@/types/domain";

export function RequestsClient({
  incoming,
  outgoing,
}: {
  incoming: SharingRequest[];
  outgoing: SharingRequest[];
}) {
  const router = useRouter();

  async function respond(id: string, decision: "accept" | "reject") {
    const r = await fetch(`/api/v1/share/requests/${id}/respond`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (!r.ok) {
      const j = await r.json();
      toast.error(j.error?.message ?? "Failed");
      return;
    }
    toast.success(decision === "accept" ? "Share accepted" : "Request declined");
    router.refresh();
  }

  const pendingIn = incoming.filter((x) => x.status === "pending");

  return (
    <div className="p-6 space-y-8 max-w-3xl">
      <section>
        <h2 className="font-semibold mb-3">Incoming requests</h2>
        {pendingIn.length === 0 ? (
          <Empty text="No pending requests." />
        ) : (
          <div className="space-y-2">
            {pendingIn.map((r) => (
              <div key={r.id} className="rounded-lg border border-border/60 bg-card/30 p-4 flex items-center gap-4">
                <Avatar>
                  <AvatarImage src={r.requester?.avatar_url ?? undefined} />
                  <AvatarFallback>{initials(r.requester?.display_name ?? "?")}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="font-medium">{r.requester?.display_name}</div>
                  <div className="text-xs text-muted-foreground">
                    asked {formatRelative(new Date(r.created_at))} · scope <b>{r.scope}</b>
                    {r.expires_in_s && <> · expires in {Math.round(r.expires_in_s / 3600)}h</>}
                  </div>
                  {r.note && <div className="mt-1 text-sm text-foreground/80 italic">&quot;{r.note}&quot;</div>}
                </div>
                <Button size="sm" variant="ghost" onClick={() => respond(r.id, "reject")}><X /> Reject</Button>
                <Button size="sm" onClick={() => respond(r.id, "accept")}><Check /> Accept</Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-semibold mb-3">Your outgoing requests</h2>
        {outgoing.length === 0 ? (
          <Empty text="No outgoing requests." />
        ) : (
          <div className="space-y-2">
            {outgoing.map((r) => (
              <div key={r.id} className="rounded-lg border border-border/40 bg-card/20 p-4 flex items-center gap-4">
                <Avatar>
                  <AvatarImage src={r.grantor?.avatar_url ?? undefined} />
                  <AvatarFallback>{initials(r.grantor?.display_name ?? "?")}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="font-medium">{r.grantor?.display_name}</div>
                  <div className="text-xs text-muted-foreground">
                    sent {formatRelative(new Date(r.created_at))}
                  </div>
                </div>
                {r.status === "pending" && <Badge variant="warn"><Clock className="size-3" /> Pending</Badge>}
                {r.status === "accepted" && <Badge variant="success">Accepted</Badge>}
                {r.status === "rejected" && <Badge variant="destructive">Rejected</Badge>}
                {r.status === "cancelled" && <Badge variant="outline">Cancelled</Badge>}
                {r.status === "expired" && <Badge variant="outline">Expired</Badge>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed border-border/60 p-6 text-sm text-muted-foreground text-center">{text}</div>;
}

function initials(name: string): string {
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
