import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="relative h-7 w-7">
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-sky-400 via-indigo-500 to-fuchsia-500 blur-sm opacity-70" />
        <div className="relative h-7 w-7 rounded-full bg-background grid place-items-center border border-border/50">
          <div className="h-2 w-2 rounded-full bg-gradient-to-br from-sky-400 to-fuchsia-500" />
        </div>
      </div>
      <span className="font-semibold tracking-tight text-base">loc-tracker</span>
    </div>
  );
}
