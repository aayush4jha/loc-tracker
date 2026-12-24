import Link from "next/link";
import { Logo } from "./logo";

export function Footer() {
  return (
    <footer className="border-t border-border/40 py-10">
      <div className="container flex flex-col md:flex-row items-center justify-between gap-5">
        <Logo />
        <nav className="flex items-center gap-6 text-sm text-muted-foreground">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/security">Security</Link>
          <Link href="mailto:security@loc-tracker.app">Report a vulnerability</Link>
        </nav>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} loc-tracker</p>
      </div>
    </footer>
  );
}
