import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, Alert, ScrollView } from "react-native";
import * as Location from "expo-location";
import { startSharing, stopSharing, flushBuffer, LOCATION_TASK } from "../src/lib/location-task";

export default function Share() {
  const [sharing, setSharing] = useState(false);
  const [perm, setPerm] = useState<{ fg: string; bg: string } | null>(null);
  const [bufferDrained, setBufferDrained] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const fg = await Location.getForegroundPermissionsAsync();
      const bg = await Location.getBackgroundPermissionsAsync();
      setPerm({ fg: fg.status, bg: bg.status });
      setSharing(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK));
    })();
  }, []);

  async function toggle() {
    try {
      if (sharing) {
        await stopSharing();
        setSharing(false);
      } else {
        await startSharing();
        setSharing(true);
      }
    } catch (e) {
      Alert.alert("Could not toggle sharing", (e as Error).message);
    }
  }

  async function flush() {
    const n = await flushBuffer();
    setBufferDrained(n);
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ padding: 20, gap: 20 }}>
      <Text style={styles.h1}>Share your location</Text>
      <Text style={styles.sub}>
        Only people you&apos;ve approved on the web will see your fixes. A persistent indicator shows you when sharing is on.
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Status</Text>
        <Row k="Foreground" v={perm?.fg ?? "…"} />
        <Row k="Background" v={perm?.bg ?? "…"} />
        <Row k="Publishing" v={sharing ? "ON" : "OFF"} />
      </View>

      <Pressable
        style={[styles.btn, sharing && styles.btnStop]}
        onPress={toggle}
      >
        <Text style={[styles.btnText, sharing && { color: "#fff" }]}>
          {sharing ? "Stop sharing" : "Start sharing"}
        </Text>
      </Pressable>

      <Pressable style={styles.secondaryBtn} onPress={flush}>
        <Text style={styles.secondaryText}>Flush offline buffer</Text>
      </Pressable>
      {bufferDrained !== null && (
        <Text style={styles.sub}>
          {bufferDrained === 0
            ? "Nothing to flush."
            : `Uploaded ${bufferDrained} buffered fix(es).`}
        </Text>
      )}
    </ScrollView>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowK}>{k}</Text>
      <Text style={styles.rowV}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0a0a0b" },
  h1: { color: "#fff", fontSize: 28, fontWeight: "600" },
  sub: { color: "#9ca3af", lineHeight: 20 },
  card: { backgroundColor: "#111113", padding: 16, borderRadius: 12, gap: 8 },
  cardTitle: { color: "#fff", fontWeight: "600", marginBottom: 4 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rowK: { color: "#9ca3af" },
  rowV: { color: "#fff", fontFamily: "Menlo" },
  btn: { backgroundColor: "#f8fafc", padding: 18, borderRadius: 12, alignItems: "center" },
  btnStop: { backgroundColor: "#ef4444" },
  btnText: { color: "#0a0a0b", fontSize: 16, fontWeight: "600" },
  secondaryBtn: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#262628",
    alignItems: "center",
  },
  secondaryText: { color: "#e5e7eb" },
});
