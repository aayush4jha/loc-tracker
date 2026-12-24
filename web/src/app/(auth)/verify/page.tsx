"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function VerifyPhonePage() {
  const router = useRouter();
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch("/api/v1/auth/otp/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, purpose: "verify" }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Could not send code");
      setStage("code");
      if (j.mode === "dev" && j.devCode) {
        setDevCode(j.devCode);
        toast.message("Dev mode", { description: `Your code is ${j.devCode}` });
      } else {
        toast.success("Code sent");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await fetch("/api/v1/auth/otp/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? "Invalid code");
      toast.success("Phone verified");
      router.push("/dashboard/map");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">
          {stage === "phone" ? "Verify your phone" : "Enter the code"}
        </CardTitle>
        <CardDescription>
          {stage === "phone"
            ? "We'll text a 6-digit code. Your number is how other users can request to see your location."
            : `We sent a code to ${phone}. Enter it to confirm this number.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {stage === "phone" ? (
          <form onSubmit={sendCode} className="space-y-4">
            <Input
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              autoFocus
              inputMode="tel"
            />
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="animate-spin" />} Send code
            </Button>
          </form>
        ) : (
          <form onSubmit={confirm} className="space-y-4">
            <Input
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D+/g, "").slice(0, 6))}
              required
              autoFocus
              inputMode="numeric"
              className="text-center tracking-[0.5em] text-lg font-mono"
            />
            {devCode && (
              <p className="text-xs text-amber-400 text-center">
                Dev mode — the code is <span className="font-mono">{devCode}</span>
              </p>
            )}
            <Button type="submit" className="w-full" disabled={loading || code.length < 4}>
              {loading && <Loader2 className="animate-spin" />} Confirm
            </Button>
            <button
              type="button"
              onClick={() => setStage("phone")}
              className="w-full text-xs text-muted-foreground hover:text-foreground"
            >
              Use a different number
            </button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
