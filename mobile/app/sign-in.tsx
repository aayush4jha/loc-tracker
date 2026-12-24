import { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable, Alert, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../src/lib/supabase";

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function go() {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return Alert.alert("Sign-in failed", error.message);
    router.replace("/");
  }

  return (
    <View style={styles.page}>
      <Text style={styles.h1}>Sign in</Text>
      <Text style={styles.sub}>Use the same credentials as the web app.</Text>

      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="email"
        placeholderTextColor="#6b7280"
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="password"
        placeholderTextColor="#6b7280"
        secureTextEntry
      />
      <Pressable style={styles.btn} onPress={go} disabled={loading}>
        {loading ? <ActivityIndicator color="#0a0a0b" /> : <Text style={styles.btnText}>Continue</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#0a0a0b", padding: 20, gap: 12 },
  h1: { color: "#fff", fontSize: 28, fontWeight: "600" },
  sub: { color: "#9ca3af", marginBottom: 12 },
  input: {
    backgroundColor: "#111113",
    borderWidth: 1,
    borderColor: "#262628",
    color: "#fff",
    padding: 14,
    borderRadius: 12,
    fontSize: 16,
  },
  btn: { marginTop: 8, backgroundColor: "#f8fafc", padding: 16, borderRadius: 12, alignItems: "center" },
  btnText: { color: "#0a0a0b", fontSize: 16, fontWeight: "600" },
});
