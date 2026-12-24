"use client";

import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";

const promises = [
  { bold: "We never fabricate.", rest: "If your friend's phone is off, we show the last known location clearly marked as historical. We don't guess." },
  { bold: "We never bypass.", rest: "We can't get location without the device publishing it — no carrier tricks, no OS exploits, no spoofing." },
  { bold: "You're always in control.", rest: "One tap revokes a share. A persistent badge shows when any share is active. Yearly consent renewals for indefinite grants." },
  { bold: "Nothing silent.", rest: "No hidden shares. No invisible viewers. Every disclosure is logged and visible to both sides." },
  { bold: "Minimum data.", rest: "Battery, altitude, history — all opt-in. History retention is user-chosen. Account deletion wipes PII in 30 days." },
  { bold: "Hard-walled access.", rest: "Postgres row-level security enforces consent at the storage layer. Even a compromised app can't read what it shouldn't." },
];

export function Privacy() {
  return (
    <section id="privacy" className="relative border-t border-border/40 py-24">
      <div className="container">
        <div className="grid lg:grid-cols-2 gap-14">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/40 px-3 py-1 text-xs text-muted-foreground mb-5">
              <ShieldCheck className="size-3.5 text-emerald-400" />
              Privacy
            </div>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
              Six promises we refuse to break.
            </h2>
            <p className="mt-5 text-muted-foreground leading-relaxed">
              Location is intimate. We treat it that way — as a hard constraint on the product, not a
              setting you have to find.
            </p>
          </div>

          <ul className="space-y-5">
            {promises.map((p, i) => (
              <motion.li
                key={p.bold}
                initial={{ opacity: 0, x: 12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 0.35, delay: i * 0.05 }}
                className="rounded-lg border border-border/60 bg-card/30 p-4"
              >
                <span className="font-semibold text-foreground">{p.bold}</span>{" "}
                <span className="text-muted-foreground">{p.rest}</span>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
