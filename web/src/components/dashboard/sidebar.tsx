"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Map as MapIcon,
  Users,
  History,
  Fence,
  Siren,
  Shield,
  Settings,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/marketing/logo";

const items = [
  { href: "/dashboard/map",      label: "Live map",    icon: MapIcon },
  { href: "/dashboard/people",   label: "People",      icon: Users },
  { href: "/dashboard/requests", label: "Requests",    icon: Bell },
  { href: "/dashboard/history",  label: "History",     icon: History },
  { href: "/dashboard/geofences",label: "Geofences",   icon: Fence },
  { href: "/dashboard/sos",      label: "Emergency",   icon: Siren },
  { href: "/dashboard/privacy",  label: "Privacy",     icon: Shield },
  { href: "/dashboard/settings", label: "Settings",    icon: Settings },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="w-60 shrink-0 border-r border-border/40 bg-card/30 backdrop-blur-xl">
      <div className="h-14 flex items-center px-5 border-b border-border/40">
        <Link href="/"><Logo /></Link>
      </div>
      <nav className="p-3 space-y-0.5">
        {items.map((it) => {
          const Icon = it.icon;
          const active = path?.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/40"
              )}
            >
              <Icon className="size-4" />
              {it.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
