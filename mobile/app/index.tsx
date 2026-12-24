import { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView } from "react-native";
import { Link, useRouter } from "expo-router";
import { supabase } from "../src/lib/supabase";

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? null);
      setChecking(false);
    });
  }, []);

  if (checking) return <View style={styles.page} />;

  return (
    <ScrollView style={styles.page} contentContainerStyle={{ padding: 20, gap: 24 }}>
      <View>
        <Text style={styles.h1}>loc-tracker</Text>
        <Text style={styles.sub}>Live location, with consent.</Text>
      </View>

      {email ? (
        <>
          <Text style={styles.body}>Signed in as {email}</Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push("/share")}>
            <Text style={styles.primaryText}>Share my location</Text>
          </Pressable>
          <Pressable style={styles.linkBtn} onPress={() => supabase.auth.signOut()}>
            <Text style={styles.linkText}>Sign out</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.body}>Sign in to let the people you approve see your location, live.</Text>
          <Link href="/sign-in" asChild>
            <Pressable style={styles.primaryBtn}>
              <Text style={styles.primaryText}>Sign in</Text>
            </Pressable>
          </Link>
        </>
      )}

      <View style={styles.rules}>
        <Text style={styles.rulesH}>What this app does</Text>
        <Text style={styles.ruleItem}>• Only publishes your fixes to people you&apos;ve explicitly approved.</Text>
        <Text style={styles.ruleItem}>• Shows a persistent indicator when sharing is on.</Text>
        <Text style={styles.ruleItem}>• Buffers offline fixes locally and syncs when you&apos;re back online.</Text>
        <Text style={styles.ruleItem}>• Never pretends to know your location when your device can&apos;t tell us.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0a0a0b" },
  h1: { color: "#fff", fontSize: 32, fontWeight: "600" },
  sub: { color: "#9ca3af", marginTop: 4 },
  body: { color: "#e5e7eb", fontSize: 16, lineHeight: 24 },
  primaryBtn: { backgroundColor: "#f8fafc", padding: 16, borderRadius: 12, alignItems: "center" },
  primaryText: { color: "#0a0a0b", fontSize: 16, fontWeight: "600" },
  linkBtn: { padding: 12, alignItems: "center" },
  linkText: { color: "#9ca3af" },
  rules: { backgroundColor: "#111113", padding: 16, borderRadius: 12, gap: 6 },
  rulesH: { color: "#fff", fontSize: 14, fontWeight: "600", marginBottom: 4 },
  ruleItem: { color: "#9ca3af", fontSize: 13, lineHeight: 20 },
});
