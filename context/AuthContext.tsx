import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";

import { createEventService } from "@/service/eventService";
import { parseSession, type Session } from "@/service/userService";

const SESSION_KEY = "recall.session";
const native = Platform.OS === "android" || Platform.OS === "ios";

interface AuthContextType {
  isLoggedIn: boolean;
  username: string | null;
  signIn: (session: Session) => Promise<void>;
  logout: () => Promise<void>;
  events: ReturnType<typeof createEventService>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function restoreSession(): Promise<Session | null> {
  // Retire the plaintext session from older builds, which also logged tokens.
  await AsyncStorage.removeItem("loggedInUser");
  if (!native) return null;
  const stored = await SecureStore.getItemAsync(SESSION_KEY);
  if (!stored) return null;
  try {
    return parseSession(JSON.parse(stored));
  } catch {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>();
  const current = useRef<Session | null>(null);

  useEffect(() => {
    let cancelled = false;
    restoreSession().catch(() => null).then((restored) => {
      if (!cancelled) {
        current.current = restored;
        setSession(restored);
      }
    });
    return () => { cancelled = true; };
  }, []);

  const signIn = useCallback(async (next: Session) => {
    if (native) {
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
    }
    current.current = next;
    setSession(next);
  }, []);

  const logout = useCallback(async () => {
    current.current = null;
    setSession(null);
    if (native) {
      try {
        await SecureStore.deleteItemAsync(SESSION_KEY);
      } catch {
        console.warn("Could not clear the stored Recall session.");
      }
    }
  }, []);

  const events = useMemo(
    () => createEventService(session ?? null, () => current.current === session, logout),
    [session, logout]
  );

  if (session === undefined) return null;

  return (
    <AuthContext.Provider
      value={{ isLoggedIn: !!session, username: session?.username ?? null, signIn, logout, events }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
