"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Shield, Zap, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 ambient-bg" />
      <div className="absolute inset-0 grid-overlay" />

      <div className="relative container pt-24 pb-28 md:pt-32 md:pb-40">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="max-w-3xl"
        >
          <Badge variant="outline" className="mb-6 gap-2 py-1 pl-1 pr-3 border-border/60">
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">NEW</span>
            Nearby Relay — keep sharing when there's no signal
          </Badge>

          <h1 className="text-5xl md:text-7xl font-semibold tracking-tight leading-[1.05]">
            Find family.{" "}
            <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">
              With permission.
            </span>
            <br />
            In real time.
          </h1>

          <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
            Enter a phone number. If they say yes, you see them live on the map. If they&apos;re
            offline, you see where they were last — never a guess.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <Button size="lg" asChild>
              <Link href="/sign-up">
                Start tracking
                <ArrowRight className="transition group-hover:translate-x-0.5" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="#how">See how it works</Link>
            </Button>
          </div>

          <div className="mt-12 flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2"><Shield className="size-4 text-emerald-400" /> Consent-first by design</div>
            <div className="flex items-center gap-2"><Zap className="size-4 text-sky-400" /> &lt;1s live updates</div>
            <div className="flex items-center gap-2"><MapPin className="size-4 text-fuchsia-400" /> Honest when offline</div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
          className="mt-16 md:mt-24 relative"
        >
          <HeroPreview />
        </motion.div>
      </div>
    </section>
  );
}

function HeroPreview() {
  return (
    <div className="relative mx-auto max-w-5xl rounded-2xl border border-border/60 bg-card/40 backdrop-blur-xl overflow-hidden shadow-2xl">
      <div className="flex items-center gap-1.5 border-b border-border/40 px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-red-500/60" />
        <span className="h-3 w-3 rounded-full bg-amber-500/60" />
        <span className="h-3 w-3 rounded-full bg-emerald-500/60" />
        <span className="ml-3 text-xs font-mono text-muted-foreground">loc-tracker — live map</span>
      </div>

      <div className="relative aspect-[16/9] bg-gradient-to-br from-slate-900 via-slate-950 to-indigo-950">
        {/* faux map grid */}
        <svg className="absolute inset-0 w-full h-full opacity-30" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="mp" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#mp)" className="text-slate-500" />
        </svg>

        {/* path */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1000 560" preserveAspectRatio="none">
          <path
            d="M 100 420 Q 300 180 480 260 T 900 160"
            stroke="url(#g)"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            strokeDasharray="6 8"
            className="animate-pulse"
          />
          <defs>
            <linearGradient id="g" x1="0" x2="1">
              <stop offset="0" stopColor="#38bdf8" />
              <stop offset="0.5" stopColor="#818cf8" />
              <stop offset="1" stopColor="#e879f9" />
            </linearGradient>
          </defs>
        </svg>

        {/* dot 1 — live */}
        <div className="absolute" style={{ left: "72%", top: "28%" }}>
          <span className="absolute inset-0 -inset-x-3 -inset-y-3 rounded-full bg-sky-400/30 animate-pulse-ring" />
          <span className="relative block h-4 w-4 rounded-full bg-sky-400 ring-4 ring-sky-400/20" />
          <div className="absolute left-7 top-0 whitespace-nowrap rounded-md bg-background/80 border border-border/50 px-2 py-1 text-xs">
            Priya · live · 9 m accuracy
          </div>
        </div>

        {/* dot 2 — last known */}
        <div className="absolute" style={{ left: "26%", top: "72%" }}>
          <span className="block h-3 w-3 rounded-full bg-muted-foreground ring-4 ring-muted-foreground/20" />
          <div className="absolute left-6 top-0 whitespace-nowrap rounded-md bg-background/80 border border-border/50 px-2 py-1 text-xs">
            Arjun · last seen 42 min ago
          </div>
        </div>
      </div>
    </div>
  );
}
