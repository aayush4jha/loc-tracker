import { supabaseServer } from "@/lib/supabase/server";
import { LiveMap } from "@/components/map/live-map";
import type { CurrentLocationXY } from "@/types/domain";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();

  const { data: locs } = await sb
    .from("v_current_locations_xy")
    .select("*");

  return (
    <div className="h-[calc(100vh-56px)] relative">
      <LiveMap initial={(locs as CurrentLocationXY[] | null) ?? []} selfId={user?.id ?? null} />
      <div className="absolute top-4 left-4 flex gap-2">
        <div className="rounded-full border border-border/60 bg-card/70 backdrop-blur-xl px-3 py-1.5 text-xs flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
          Live
        </div>
        <div className="rounded-full border border-border/60 bg-card/70 backdrop-blur-xl px-3 py-1.5 text-xs flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          Buffering
        </div>
        <div className="rounded-full border border-border/60 bg-card/70 backdrop-blur-xl px-3 py-1.5 text-xs flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
          Historical
        </div>
      </div>
    </div>
  );
}
