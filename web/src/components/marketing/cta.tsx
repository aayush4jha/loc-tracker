import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export function CTA() {
  return (
    <section className="relative border-t border-border/40 py-24">
      <div className="container">
        <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-slate-900 to-indigo-950 p-10 md:p-16 text-center">
          <div className="absolute inset-0 grid-overlay opacity-40" />
          <div className="relative">
            <h2 className="text-3xl md:text-5xl font-semibold tracking-tight">
              Ready when your family is.
            </h2>
            <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
              Create an account, verify your number, invite the people you trust. We&apos;ll handle
              the rest — including the part where we tell you the truth when things are offline.
            </p>
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button size="lg" asChild>
                <Link href="/sign-up">
                  Create your free account <ArrowRight />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/docs">Read the docs</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
