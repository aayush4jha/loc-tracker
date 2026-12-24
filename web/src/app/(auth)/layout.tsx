import Link from "next/link";
import { Logo } from "@/components/marketing/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen ambient-bg relative">
      <div className="absolute inset-0 grid-overlay opacity-50" />
      <div className="relative container flex min-h-screen flex-col">
        <div className="pt-6">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <div className="flex-1 grid place-items-center">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <div className="pb-6 text-xs text-muted-foreground text-center">
          By continuing you agree to the <Link href="/terms" className="underline">terms</Link> and{" "}
          <Link href="/privacy" className="underline">privacy policy</Link>.
        </div>
      </div>
    </div>
  );
}
