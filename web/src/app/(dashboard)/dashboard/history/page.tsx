import { supabaseServer } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;

  const from = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data } = await sb
    .from("v_location_records_xy")
    .select("id, captured_at, lat, lng, accuracy_m, speed_mps")
    .eq("user_id", user.id)
    .gte("captured_at", from)
    .order("captured_at", { ascending: false })
    .limit(500);

  const points = data ?? [];
  const distance = computeDistanceM(points.map((p) => ({ lat: p.lat, lng: p.lng })));

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Your history</h1>
        <p className="text-sm text-muted-foreground mt-1">Last 24 hours. Retention is set under Settings.</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Stat label="Fixes recorded" value={points.length.toString()} />
        <Stat label="Distance travelled" value={`${(distance / 1000).toFixed(2)} km`} />
        <Stat label="First fix" value={points.at(-1) ? new Date(points.at(-1)!.captured_at).toLocaleTimeString() : "—"} />
      </div>

      <Card>
        <CardHeader><CardTitle>Recent fixes</CardTitle></CardHeader>
        <CardContent>
          {points.length === 0 ? (
            <p className="text-sm text-muted-foreground">No fixes recorded yet. Install the mobile app to start publishing.</p>
          ) : (
            <div className="divide-y divide-border/40">
              {points.slice(0, 50).map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2 text-sm">
                  <span className="font-mono text-xs text-muted-foreground">
                    {new Date(p.captured_at).toLocaleTimeString()}
                  </span>
                  <span className="font-mono text-xs">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span>
                  <Badge variant="outline">±{Math.round(p.accuracy_m ?? 0)} m</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/30 p-5">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      <div className="mt-2 text-3xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}

function computeDistanceM(pts: { lat: number; lng: number }[]): number {
  if (pts.length < 2) return 0;
  let m = 0;
  for (let i = 1; i < pts.length; i++) m += haversine(pts[i - 1]!, pts[i]!);
  return m;
}

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
