"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Search, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function Topbar({ activeShares }: { activeShares: number }) {
  const router = useRouter();
  const [q, setQ] = useState("");

  async function logout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    toast.success("Signed out");
    router.push("/sign-in");
  }

  function discover() {
    if (!q.trim()) return;
    const u = new URL("/dashboard/people", window.location.origin);
    u.searchParams.set("phone", q.trim());
    router.push(u.toString());
  }

  return (
    <header className="h-14 border-b border-border/40 bg-background/70 backdrop-blur-xl px-5 flex items-center gap-4">
      <div className="relative w-full max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          placeholder="Find by phone  +91 98765 43210"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && discover()}
          className="pl-9"
        />
      </div>
      {activeShares > 0 && (
        <Badge variant="success" className="gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          {activeShares} sharing with you
        </Badge>
      )}
      <div className="flex-1" />
      <Button size="sm" onClick={discover} disabled={!q.trim()}>
        <Plus /> Request access
      </Button>
      <Button size="icon" variant="ghost" onClick={logout} title="Sign out">
        <LogOut />
      </Button>
    </header>
  );
}
