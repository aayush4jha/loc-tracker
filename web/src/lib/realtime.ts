"use client";

import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/browser";

export type LiveLocation = {
  user_id: string;
  lat: number;
  lng: number;
  accuracy_m: number | null;
  speed_mps: number | null;
  heading_deg: number | null;
  battery_pct: number | null;
  availability: "live" | "buffering" | "gps_off" | "stale" | "unknown";
  captured_at: string;
  updated_at: string;
};

export function useLiveLocations(
  userIds: string[],
  onChange: (payload: Partial<LiveLocation> & { user_id: string }) => void
) {
  const chanRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (userIds.length === 0) return;
    const sb = supabaseBrowser();

    const chan = sb
      .channel(`loc:${userIds.sort().join(",")}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "current_locations",
          filter: `user_id=in.(${userIds.join(",")})`,
        },
        (ev) => onChange(ev.new as any)
      )
      .subscribe();

    chanRef.current = chan;
    return () => {
      chan.unsubscribe();
      chanRef.current = null;
    };
  }, [userIds.join(","), onChange]);
}

export function usePermissionRevocations(onRevoke: (ev: { grantor_id: string; grantee_id: string; scope: string }) => void) {
  useEffect(() => {
    const sb = supabaseBrowser();
    const chan = sb
      .channel("perm-revokes")
      .on("postgres_changes", {
        event: "UPDATE",
        schema: "public",
        table: "sharing_permissions",
      }, (ev) => {
        const row = ev.new as any;
        const old = ev.old as any;
        if (row?.revoked_at && !old?.revoked_at) onRevoke(row);
      })
      .subscribe();
    return () => { chan.unsubscribe(); };
  }, [onRevoke]);
}
