import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "../src/lib/location-task"; // registers the background task

export default function Root() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#0a0a0b" },
          headerTintColor: "#fff",
          contentStyle: { backgroundColor: "#0a0a0b" },
        }}
      >
        <Stack.Screen name="index" options={{ title: "loc-tracker" }} />
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
        <Stack.Screen name="share" options={{ title: "Share" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
