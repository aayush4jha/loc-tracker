"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Fence, Plus, Trash2, Home, Briefcase, GraduationCap, MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Fence = {
  id: string;
  name: string;
  shape: "circle" | "polygon";
  radius_m: number | null;
  alerts_enabled: boolean;
};

const presets = [
  { icon: Home,         name: "Home",   radius: 150 },
  { icon: Briefcase,    name: "Office", radius: 100 },
  { icon: GraduationCap,name: "School", radius: 200 },
  { icon: MapPin,       name: "Custom", radius: 250 },
];

export function GeofencesClient({ initial }: { initial: Fence[] }) {
  const [fences, setFences] = useState<Fence[]>(initial);
  const [name, setName] = useState("Home");
  const [lat, setLat] = useState("21.1702");
  const [lng, setLng] = useState("72.8311");
  const [radius, setRadius] = useState("200");
  const [loading, setLoading] = useState(false);

  async function create() {
    setLoading(true);
    try {
      const r = await fetch("/api/v1/geofences", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          shape: "circle",
          center: { lat: parseFloat(lat), lng: parseFloat(lng) },
          radiusM: parseFloat(radius),
          alertsEnabled: true,
          memberIds: [],
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Could not create");
      setFences((xs) => [...xs, j.geofence]);
      toast.success(`Geofence "${j.geofence.name}" created`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function remove(id: string) {
    const r = await fetch(`/api/v1/geofences/${id}`, { method: "DELETE" });
    if (!r.ok) return toast.error("Could not delete");
    setFences((xs) => xs.filter((x) => x.id !== id));
    toast.success("Deleted");
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Geofences</h1>
        <p className="text-sm text-muted-foreground mt-1">Virtual boundaries that alert on enter/exit, when a user is sharing with you.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Plus className="size-5" /> New geofence</CardTitle>
          <CardDescription>Circle fences for quick setup. Draw polygons on the map (coming soon).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            {presets.map((p) => {
              const Icon = p.icon;
              return (
                <Button
                  key={p.name}
                  size="sm"
                  variant={name === p.name ? "default" : "outline"}
                  onClick={() => { setName(p.name); setRadius(String(p.radius)); }}
                >
                  <Icon /> {p.name}
                </Button>
              );
            })}
          </div>
          <div className="grid sm:grid-cols-4 gap-2">
            <div className="sm:col-span-1">
              <label className="text-xs text-muted-foreground mb-1 block">Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Latitude</label>
              <Input inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Longitude</label>
              <Input inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Radius (m)</label>
              <Input inputMode="decimal" value={radius} onChange={(e) => setRadius(e.target.value)} />
            </div>
          </div>
          <Button onClick={create} disabled={loading}>
            Create geofence
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your geofences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {fences.length === 0 ? (
            <p className="text-sm text-muted-foreground">No geofences yet — create one above.</p>
          ) : (
            fences.map((f) => (
              <div key={f.id} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                <div className="flex items-center gap-3">
                  <Fence className="size-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium">{f.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {f.shape === "circle" ? `${f.radius_m}m circle` : "polygon"}
                      {f.alerts_enabled && <> · alerts on</>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {f.alerts_enabled && <Badge variant="success">Live</Badge>}
                  <Button size="icon" variant="ghost" onClick={() => remove(f.id)}><Trash2 /></Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
