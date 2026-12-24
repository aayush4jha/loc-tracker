"use client";

import { motion } from "framer-motion";

const steps = [
  { n: "01", title: "Enter the phone number", body: "We check if it belongs to a registered loc-tracker user and that it's been SMS-verified. Nothing else is ever enough." },
  { n: "02", title: "Request permission", body: "They get a push with the scope — live, last-known, or history — and an expiry. They tap accept or reject. Nothing happens without that tap." },
  { n: "03", title: "See them live", body: "Their device starts publishing GPS fixes over an encrypted WebSocket. The map updates in under a second. Accuracy and freshness are always shown." },
  { n: "04", title: "Revoke any time", body: "Either side can stop the share with one tap. The map goes grey within a second and their device stops transmitting." },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative border-t border-border/40 py-24">
      <div className="container">
        <div className="max-w-2xl mb-16">
          <p className="text-sm uppercase tracking-widest text-muted-foreground mb-3">How it works</p>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
            Four steps. No surprises.
          </h2>
        </div>

        <ol className="relative grid md:grid-cols-4 gap-6">
          {steps.map((s, i) => (
            <motion.li
              key={s.n}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
              className="relative rounded-xl border border-border/60 bg-card/40 p-6"
            >
              <div className="font-mono text-xs text-muted-foreground">{s.n}</div>
              <h3 className="mt-2 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{s.body}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
