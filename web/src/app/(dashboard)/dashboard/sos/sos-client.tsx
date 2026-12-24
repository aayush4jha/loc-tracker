"use client";

import { useState, useRef } from "react";
import { toast } from "sonner";
import { Siren, Phone, Plus, Check, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatRelative } from "@/lib/utils";

type Contact = {
  id: string;
  display_name: string;
  phone_e164: string | null;
  email: string | null;
  priority: number;
  sos_notify: boolean;
};

type Event = {
  id: string;
  status: "open" | "acknowledged" | "resolved" | "false_alarm";
  created_at: string;
  message: string | null;
};

export function SOSClient({ contacts: c0, events: e0 }: { contacts: Contact[]; events: Event[] }) {
  const [contacts, setContacts] = useState(c0);
  const [events, setEvents] = useState(e0);
  const [pressing, setPressing] = useState(false);
  const [pressProgress, setPressProgress] = useState(0);
  const timer = useRef<number | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  function startPress() {
    setPressing(true);
    setPressProgress(0);
    const started = Date.now();
    timer.current = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const pct = Math.min(1, elapsed / 1500);
      setPressProgress(pct);
      if (pct >= 1) {
        cancelPress();
        trigger();
      }
    }, 50);
  }

  function cancelPress() {
    setPressing(false);
    setPressProgress(0);
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }

  async function trigger() {
    const pos = await getPosition();
    const r = await fetch("/api/v1/sos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lat: pos?.lat,
        lng: pos?.lng,
        accuracyM: pos?.accuracy,
        quietMode: false,
      }),
    });
    const j = await r.json();
    if (!r.ok) {
      toast.error(j.error?.message ?? "SOS failed");
      return;
    }
    toast.success(`SOS sent — ${j.contactsNotified} contact(s) notified`);
    setEvents((xs) => [
      { id: j.eventId, status: "open", created_at: new Date().toISOString(), message: null },
      ...xs,
    ]);
  }

  async function addContact() {
    if (!name) return;
    const r = await fetch("/api/v1/trusted-contacts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: name, phone: phone || undefined }),
    });
    const j = await r.json();
    if (!r.ok) {
      toast.error(j.error?.message ?? "Could not add");
      return;
    }
    setContacts((xs) => [...xs, j.contact]);
    setName("");
    setPhone("");
    toast.success("Contact added");
  }

  async function resolve(id: string, falseAlarm: boolean) {
    const r = await fetch(`/api/v1/sos/${id}/resolve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ falseAlarm }),
    });
    if (!r.ok) return toast.error("Could not resolve");
    setEvents((xs) => xs.map((e) => (e.id === id ? { ...e, status: falseAlarm ? "false_alarm" : "resolved" } : e)));
    toast.success(falseAlarm ? "Marked as false alarm" : "Resolved");
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-red-500/15 grid place-items-center">
          <Siren className="size-5 text-red-400" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Emergency</h1>
          <p className="text-sm text-muted-foreground">
            One-touch alert to your trusted contacts. Hold for 1.5 seconds to confirm.
          </p>
        </div>
      </div>

      <Card className="border-red-500/30 bg-gradient-to-br from-red-500/5 to-transparent">
        <CardContent className="p-10 grid place-items-center">
          <button
            onMouseDown={startPress}
            onTouchStart={startPress}
            onMouseUp={cancelPress}
            onMouseLeave={cancelPress}
            onTouchEnd={cancelPress}
            className="relative h-40 w-40 rounded-full grid place-items-center group"
          >
            <span className="absolute inset-0 rounded-full bg-red-500/20 blur-2xl group-active:bg-red-500/40 transition" />
            <span className="absolute inset-0 rounded-full border-4 border-red-500/40" />
            <span
              className="absolute inset-0 rounded-full border-4 border-red-500"
              style={{
                clipPath: pressing
                  ? `inset(0 ${(1 - pressProgress) * 100}% 0 0)`
                  : "inset(0 100% 0 0)",
                transition: "clip-path 60ms linear",
              }}
            />
            <div className="relative text-center">
              <Siren className="size-10 text-red-400 mx-auto" />
              <div className="text-sm font-semibold mt-1">
                {pressing ? "Hold..." : "SOS"}
              </div>
            </div>
          </button>
          <p className="mt-6 text-xs text-muted-foreground text-center max-w-xs">
            Holding this sends your current location (if available) to every trusted contact marked for SOS.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Plus className="size-5" /> Trusted contacts</CardTitle>
          <CardDescription>These people get pinged when you press SOS. Order them by priority.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="+91 …" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
            <Button onClick={addContact} disabled={!name}>Add</Button>
          </div>
          {contacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No contacts yet.</p>
          ) : (
            contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                <div>
                  <div className="font-medium">{c.display_name}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2">
                    {c.phone_e164 && <><Phone className="size-3" /> {c.phone_e164}</>}
                    {c.email && <>· {c.email}</>}
                  </div>
                </div>
                <Badge variant={c.sos_notify ? "success" : "outline"}>
                  {c.sos_notify ? "SOS on" : "SOS off"}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent events</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events yet. Hopefully it stays that way.</p>
          ) : (
            events.map((e) => (
              <div key={e.id} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <Siren className={`size-4 ${e.status === "open" ? "text-red-400" : "text-muted-foreground"}`} />
                  <div>
                    <div className="text-sm">{formatRelative(new Date(e.created_at))}</div>
                    {e.message && <div className="text-xs text-muted-foreground">{e.message}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={e.status === "open" ? "destructive" : e.status === "false_alarm" ? "outline" : "success"}>
                    {e.status.replace("_", " ")}
                  </Badge>
                  {e.status === "open" && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => resolve(e.id, true)}><X /> False alarm</Button>
                      <Button size="sm" onClick={() => resolve(e.id, false)}><Check /> I&apos;m safe</Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function getPosition(): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 10_000 }
    );
  });
}
