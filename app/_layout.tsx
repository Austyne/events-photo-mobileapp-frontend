import React from "react";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "react-native-reanimated";

import { AppThemeProvider } from "@/theme/ThemeProvider";
import { AuthProvider, useAuth } from "@/context/AuthContext";

export const unstable_settings = {
  anchor: "(tabs)",
};

function RecallStack() {
  const { isLoggedIn } = useAuth();
  return (
    <Stack
      screenOptions={({ theme }) => ({
        contentStyle: { backgroundColor: theme.colors.background },
      })}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="modal" options={{ presentation: "modal", title: "Modal" }} />
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="event-details" options={{ headerShown: false, presentation: "card" }} />
        <Stack.Screen name="camera-test" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppThemeProvider>
          <RecallStack />
        </AppThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
