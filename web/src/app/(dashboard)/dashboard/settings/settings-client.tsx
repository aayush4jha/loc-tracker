"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Phone, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

type Settings = {
  discoverable_by_phone: boolean;
  default_share_scope: "live" | "last_known" | "history";
  default_share_ttl_s: number;
  history_retention_days: number;
  battery_opt_in: boolean;
  nearby_relay_opt_in: boolean;
};

export function SettingsClient({
  profile,
  phones,
  email,
}: {
  profile: { display_name: string; avatar_url: string | null; settings: Settings };
  phones: Array<{ phone_e164: string; is_primary: boolean }>;
  email: string;
}) {
  const [name, setName] = useState(profile.display_name);
  const [settings, setSettings] = useState<Settings>(profile.settings);
  const [pending, start] = useTransition();

  function save(patch: Partial<Settings> | { displayName?: string }) {
    start(async () => {
      const payload: any = {};
      if ("displayName" in patch && patch.displayName !== undefined) payload.displayName = patch.displayName;
      if (Object.keys(patch).length) {
        payload.settings = { ...settings, ...patch };
      }
      const r = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        toast.error("Could not save");
        return;
      }
      toast.success("Saved");
      if ("settings" in payload) setSettings(payload.settings);
    });
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Display name</label>
            <div className="flex gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
              <Button disabled={pending || name === profile.display_name} onClick={() => save({ displayName: name } as any)}>
                Save
              </Button>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Email</label>
            <Input value={email} disabled />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Phone numbers</CardTitle>
          <CardDescription>Used for discovery and OTP verification.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {phones.length === 0 && <p className="text-sm text-muted-foreground">No numbers yet.</p>}
          {phones.map((p) => (
            <div key={p.phone_e164} className="flex items-center justify-between py-2 text-sm">
              <span className="flex items-center gap-2"><Phone className="size-4 text-muted-foreground" /> {p.phone_e164}</span>
              <div className="flex gap-2">
                {p.is_primary && <Badge variant="secondary">Primary</Badge>}
                <Badge variant="success"><Check className="size-3" /> Verified</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Discovery & sharing defaults</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Row
            title="Discoverable by phone number"
            description="When off, no one can find you by entering your number. Existing shares still work."
            on={settings.discoverable_by_phone}
            onChange={(v) => save({ discoverable_by_phone: v })}
          />
          <Row
            title="Share battery level by default"
            description="When viewers are allowed to see battery. Always opt-in."
            on={settings.battery_opt_in}
            onChange={(v) => save({ battery_opt_in: v })}
          />
          <Row
            title="Enable Nearby Relay"
            description="Forward your signed position envelope over BLE when offline. Off by default."
            on={settings.nearby_relay_opt_in}
            onChange={(v) => save({ nearby_relay_opt_in: v })}
          />
          <div className="pt-2">
            <label className="text-xs text-muted-foreground mb-1 block">History retention</label>
            <div className="flex gap-2">
              {[0, 7, 30, 90, 365].map((d) => (
                <Button
                  key={d}
                  size="sm"
                  variant={settings.history_retention_days === d ? "default" : "outline"}
                  onClick={() => save({ history_retention_days: d })}
                  disabled={pending}
                >
                  {d === 0 ? "Don't store" : `${d}d`}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({
  title,
  description,
  on,
  onChange,
}: {
  title: string;
  description: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <div className="font-medium text-sm">{title}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <Switch checked={on} onCheckedChange={onChange} />
    </div>
  );
}
