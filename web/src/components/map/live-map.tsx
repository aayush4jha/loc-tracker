"use client";

import { useEffect, useMemo, useState } from "react";
import Map, { Marker, Popup, NavigationControl, Source, Layer } from "react-map-gl/mapbox";
import "mapbox-gl/dist/mapbox-gl.css";
import { formatRelative } from "@/lib/utils";
import { env } from "@/lib/env";
import { useLiveLocations, type LiveLocation } from "@/lib/realtime";
import type { CurrentLocationXY } from "@/types/domain";

type Props = {
  initial: CurrentLocationXY[];
  selfId: string | null;
};

export function LiveMap({ initial, selfId }: Props) {
  const [locs, setLocs] = useState<Map<string, LiveLocation>>(
    () => new Map(initial.map((l) => [l.user_id, toLive(l)]))
  );
  const [selected, setSelected] = useState<string | null>(null);

  const userIds = useMemo(() => Array.from(locs.keys()), [locs]);

  useLiveLocations(userIds, (p) => {
    setLocs((prev) => {
      const next = new Map(prev);
      const existing = next.get(p.user_id);
      next.set(p.user_id, { ...(existing ?? emptyLive(p.user_id)), ...p });
      return next;
    });
  });

  const center = useMemo(() => {
    const anyLoc = locs.values().next().value;
    return anyLoc ? { lat: anyLoc.lat, lng: anyLoc.lng, zoom: 13 } : { lat: 21.17, lng: 72.83, zoom: 11 };
  }, [locs]);

  if (!env.public.mapboxToken) {
    return (
      <div className="h-full grid place-items-center text-sm text-muted-foreground">
        Set <code className="font-mono">NEXT_PUBLIC_MAPBOX_TOKEN</code> to enable the map.
      </div>
    );
  }

  return (
    <Map
      initialViewState={{ longitude: center.lng, latitude: center.lat, zoom: center.zoom }}
      mapStyle="mapbox://styles/mapbox/dark-v11"
      mapboxAccessToken={env.public.mapboxToken}
      style={{ width: "100%", height: "100%" }}
    >
      <NavigationControl position="top-right" />

      {[...locs.values()].map((l) => {
        const isSelf = l.user_id === selfId;
        const fresh =
          l.captured_at && Date.now() - new Date(l.captured_at).getTime() < 60_000;
        const palette = paletteFor(l.availability, fresh ?? false, isSelf);

        return (
          <Marker key={l.user_id} longitude={l.lng} latitude={l.lat} anchor="center">
            <button
              onClick={() => setSelected(l.user_id)}
              className="relative group"
              title={isSelf ? "You" : "Live"}
            >
              {l.availability === "live" && fresh && (
                <span
                  className="absolute inset-0 -inset-x-4 -inset-y-4 rounded-full animate-pulse-ring"
                  style={{ background: palette.ring }}
                />
              )}
              <span
                className="relative block rounded-full ring-4"
                style={{
                  background: palette.dot,
                  boxShadow: palette.glow,
                  width: 14,
                  height: 14,
                  borderColor: palette.dot,
                  // @ts-expect-error inline CSS vars
                  "--tw-ring-color": palette.ring,
                }}
              />
            </button>

            {l.accuracy_m && fresh && (
              <AccuracyCircle lat={l.lat} lng={l.lng} accuracy={l.accuracy_m} />
            )}
          </Marker>
        );
      })}

      {selected && locs.get(selected) && (
        <Popup
          longitude={locs.get(selected)!.lng}
          latitude={locs.get(selected)!.lat}
          anchor="top"
          offset={16}
          onClose={() => setSelected(null)}
          closeOnClick={false}
        >
          <LocPopup loc={locs.get(selected)!} />
        </Popup>
      )}
    </Map>
  );
}

function LocPopup({ loc }: { loc: LiveLocation }) {
  const captured = loc.captured_at ? new Date(loc.captured_at) : null;
  const fresh = captured && Date.now() - captured.getTime() < 60_000;
  return (
    <div className="min-w-[200px] p-2 space-y-1">
      <div className="flex items-center gap-2">
        {loc.availability === "live" && fresh && (
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        )}
        <span className="text-xs font-mono text-muted-foreground">{loc.user_id.slice(0, 8)}</span>
      </div>
      <div className="text-xs text-muted-foreground space-y-0.5">
        {loc.availability === "gps_off" && <div>GPS turned off</div>}
        {loc.availability === "buffering" && <div>Offline — syncing when back online</div>}
        {loc.availability === "stale" && <div>Not reachable — last seen {captured ? formatRelative(captured) : "—"}</div>}
        {loc.accuracy_m != null && <div>±{Math.round(loc.accuracy_m)} m</div>}
        {loc.speed_mps != null && <div>{(loc.speed_mps * 3.6).toFixed(1)} km/h</div>}
        {loc.battery_pct != null && <div>battery {loc.battery_pct}%</div>}
      </div>
    </div>
  );
}

function AccuracyCircle({ lat, lng, accuracy }: { lat: number; lng: number; accuracy: number }) {
  // Approximate circle polygon (16 segments) in degrees. Good enough for < 2km viz; use turf.js for larger.
  const pts = [];
  const R = 6_371_000;
  for (let i = 0; i <= 32; i++) {
    const angle = (i / 32) * 2 * Math.PI;
    const dLat = (accuracy * Math.cos(angle)) / R;
    const dLng = (accuracy * Math.sin(angle)) / (R * Math.cos((lat * Math.PI) / 180));
    pts.push([lng + (dLng * 180) / Math.PI, lat + (dLat * 180) / Math.PI]);
  }
  return (
    <Source
      id={`acc-${lat}-${lng}`}
      type="geojson"
      data={{
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [pts] },
        properties: {},
      }}
    >
      <Layer
        id={`acc-fill-${lat}-${lng}`}
        type="fill"
        paint={{ "fill-color": "#38bdf8", "fill-opacity": 0.08 }}
      />
      <Layer
        id={`acc-line-${lat}-${lng}`}
        type="line"
        paint={{ "line-color": "#38bdf8", "line-opacity": 0.3, "line-width": 1 }}
      />
    </Source>
  );
}

function paletteFor(availability: LiveLocation["availability"], fresh: boolean, isSelf: boolean) {
  if (isSelf)
    return { dot: "#a78bfa", ring: "rgba(167, 139, 250, 0.35)", glow: "0 0 24px rgba(167,139,250,.45)" };
  if (availability === "live" && fresh)
    return { dot: "#38bdf8", ring: "rgba(56, 189, 248, 0.35)", glow: "0 0 24px rgba(56,189,248,.5)" };
  if (availability === "buffering")
    return { dot: "#f59e0b", ring: "rgba(245,158,11,0.3)", glow: "0 0 14px rgba(245,158,11,.4)" };
  if (availability === "gps_off")
    return { dot: "#64748b", ring: "rgba(100,116,139,0.3)", glow: "none" };
  return { dot: "#94a3b8", ring: "rgba(148,163,184,0.25)", glow: "none" };
}

function toLive(x: CurrentLocationXY): LiveLocation {
  return {
    user_id: x.user_id,
    lat: x.lat,
    lng: x.lng,
    accuracy_m: x.accuracy_m,
    speed_mps: x.speed_mps,
    heading_deg: x.heading_deg,
    battery_pct: x.battery_pct,
    availability: x.availability,
    captured_at: x.captured_at,
    updated_at: x.updated_at,
  };
}

function emptyLive(user_id: string): LiveLocation {
  return {
    user_id,
    lat: 0,
    lng: 0,
    accuracy_m: null,
    speed_mps: null,
    heading_deg: null,
    battery_pct: null,
    availability: "unknown",
    captured_at: "",
    updated_at: "",
  };
}
