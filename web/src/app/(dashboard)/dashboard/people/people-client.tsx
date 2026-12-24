"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Phone, Shield, X, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatRelative } from "@/lib/utils";
import type { UserRef } from "@/types/domain";

type Perm = {
  id: string;
  scope: "live" | "last_known" | "history";
  granted_at: string;
  expires_at: string | null;
  grantor?: UserRef;
  grantee?: UserRef;
};

export function PeopleClient({
  selfId,
  initialPhone,
  outgoing,
  incoming,
}: {
  selfId: string | null;
  initialPhone: string;
  outgoing: Perm[];
  incoming: Perm[];
}) {
  const [phone, setPhone] = useState(initialPhone);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [found, setFound] = useState<UserRef | null>(null);

  async function discover() {
    setLoading(true);
    setFound(null);
    try {
      const r = await fetch("/api/v1/discover", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Not found");
      setFound(j.user);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function request() {
    if (!found) return;
    setLoading(true);
    try {
      const r = await fetch("/api/v1/share/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          granteeUserId: found.id,
          scope: "live",
          expiresInSeconds: 86400,
          note,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Could not send request");
      toast.success(`Request sent to ${found.display_name}`);
      setFound(null);
      setPhone("");
      setNote("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function revoke(id: string) {
    const r = await fetch(`/api/v1/share/permissions/${id}`, { method: "DELETE" });
    if (!r.ok) {
      toast.error("Could not revoke");
      return;
    }
    toast.success("Share revoked");
    location.reload();
  }

  return (
    <div className="p-6 space-y-8 max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2"><UserPlus className="size-5" /> Request access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="pl-9"
                inputMode="tel"
              />
            </div>
            <Button onClick={discover} disabled={!phone || loading}>
              {loading && <Loader2 className="animate-spin" />} Look up
            </Button>
          </div>

          {found && (
            <div className="rounded-lg border border-border/60 bg-card/40 p-4 flex items-center gap-4">
              <Avatar>
                <AvatarImage src={found.avatar_url ?? undefined} />
                <AvatarFallback>{initials(found.display_name)}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="font-medium">{found.display_name}</div>
                <div className="text-xs text-muted-foreground">We&apos;ll ask them for permission.</div>
              </div>
              <Input
                placeholder="Optional note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={280}
                className="max-w-[260px]"
              />
              <Button onClick={request} disabled={loading}>Send request</Button>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            We never share location without the other person&apos;s explicit consent. Lookups are rate-limited.
          </p>
        </CardContent>
      </Card>

      <Section title="Who you can see" hint="People sharing their location with you">
        {incoming.length === 0 ? (
          <Empty text="Nobody is sharing with you yet. Request access above or wait for someone to add you." />
        ) : (
          incoming.map((p) => (
            <Row
              key={p.id}
              who={p.grantor!}
              scope={p.scope}
              grantedAt={new Date(p.granted_at)}
              expiresAt={p.expires_at ? new Date(p.expires_at) : null}
              onRevoke={() => revoke(p.id)}
              revokeLabel="Stop viewing"
            />
          ))
        )}
      </Section>

      <Section title="Who can see you" hint="People you've granted access to">
        {outgoing.length === 0 ? (
          <Empty text="You haven't granted access to anyone. When someone requests, you'll see it under Requests." />
        ) : (
          outgoing.map((p) => (
            <Row
              key={p.id}
              who={p.grantee!}
              scope={p.scope}
              grantedAt={new Date(p.granted_at)}
              expiresAt={p.expires_at ? new Date(p.expires_at) : null}
              onRevoke={() => revoke(p.id)}
              revokeLabel="Revoke"
            />
          ))
        )}
      </Section>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Row({
  who,
  scope,
  grantedAt,
  expiresAt,
  onRevoke,
  revokeLabel,
}: {
  who: UserRef;
  scope: "live" | "last_known" | "history";
  grantedAt: Date;
  expiresAt: Date | null;
  onRevoke: () => void;
  revokeLabel: string;
}) {
  const expiring = expiresAt && expiresAt.getTime() - Date.now() < 24 * 3600 * 1000;
  return (
    <div className="rounded-lg border border-border/50 bg-card/30 p-3 flex items-center gap-4">
      <Avatar>
        <AvatarImage src={who.avatar_url ?? undefined} />
        <AvatarFallback>{initials(who.display_name)}</AvatarFallback>
      </Avatar>
      <div className="flex-1">
        <div className="font-medium">{who.display_name}</div>
        <div className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
          <Shield className="size-3" /> {scope === "live" ? "Live" : scope === "last_known" ? "Last-known" : "History"}
          <span>·</span>
          <span>granted {formatRelative(grantedAt)}</span>
          {expiresAt && (
            <>
              <span>·</span>
              <span>expires {formatRelative(expiresAt)}</span>
            </>
          )}
        </div>
      </div>
      {expiring && <Badge variant="warn">Expiring</Badge>}
      <Button size="sm" variant="ghost" onClick={onRevoke}><X /> {revokeLabel}</Button>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border/60 p-6 text-sm text-muted-foreground text-center">
      {text}
    </div>
  );
}

function initials(name: string): string {
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
