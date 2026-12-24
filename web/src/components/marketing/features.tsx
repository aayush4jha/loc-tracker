"use client";

import { motion } from "framer-motion";
import {
  Phone,
  Satellite,
  WifiOff,
  Siren,
  Fence,
  History,
  Users,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const items = [
  {
    icon: Phone,
    title: "Phone-number discovery",
    body: "Enter a number, we check if it's a verified user, then ask them for permission. Enumeration is rate-limited.",
  },
  {
    icon: Satellite,
    title: "Live GPS tracking",
    body: "Latitude, longitude, accuracy radius, speed, heading, timestamp. Real-time via WebSockets.",
  },
  {
    icon: WifiOff,
    title: "Offline intelligence",
    body: "Four scenarios handled honestly: no internet, GPS off, phone off, no signal. Never a fabricated dot.",
  },
  {
    icon: Siren,
    title: "Emergency SOS",
    body: "One-tap panic, auto-notify contacts, last-known share. Quiet mode available. Timeline for aftercare.",
  },
  {
    icon: Fence,
    title: "Geofencing",
    body: "Draw home, office, school, custom boundaries. Get enter / exit alerts for sharing members.",
  },
  {
    icon: History,
    title: "Location history",
    body: "Timeline, route replay, visited places, distance travelled. User-controlled retention.",
  },
  {
    icon: Users,
    title: "Family groups",
    body: "Shared circles with per-member permission. Revoke individuals, add trusted contacts.",
  },
  {
    icon: ShieldCheck,
    title: "Privacy by design",
    body: "Row-level security, audit log, consent ledger, encrypted at rest and in transit.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative border-t border-border/40 py-24">
      <div className="container">
        <div className="max-w-2xl mb-16">
          <p className="text-sm uppercase tracking-widest text-muted-foreground mb-3">Features</p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
            Everything location — nothing you can&apos;t trust.
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((it, i) => {
            const Icon = it.icon;
            return (
              <motion.div
                key={it.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.4, delay: (i % 4) * 0.06 }}
              >
                <Card className="h-full">
                  <CardContent className="p-6">
                    <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-sky-500/15 to-indigo-500/15 border border-border/50 grid place-items-center mb-4">
                      <Icon className="size-5 text-sky-300" />
                    </div>
                    <h3 className="font-semibold">{it.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{it.body}</p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
