import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { clearAuth, readAuth, writeAuth } from "./storage";
import type { AuthState, AuthUser } from "./types";

type LoginInput = {
  email: string;
  password: string;
  rememberMe: boolean;
};

type AuthContextValue = {
  state: AuthState;
  isAuthenticated: boolean;
  login: (input: LoginInput) => Promise<void>;
  logout: () => void;
  updateUser: (updates: Partial<AuthUser>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY: AuthState = { user: null, token: null };

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>(() => readAuth() ?? EMPTY);

  const login = useCallback(async ({ email, password, rememberMe }: LoginInput) => {
    if (!email || !password) throw new Error("Missing credentials");

    const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
    const res = await fetch(`${apiUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, rememberMe }),
    });

    const json = (await res.json().catch(() => null)) as any;
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error ?? "Unable to sign in");
    }

    const next: AuthState = { user: json.data.user as AuthUser, token: json.data.token as string };
    setState(next);
    writeAuth(next, rememberMe ? "local" : "session");
  }, []);

  const logout = useCallback(() => {
    setState(EMPTY);
    clearAuth();
  }, []);

  const updateUser = useCallback(async (updates: Partial<AuthUser>) => {
    setState((prev) => {
      if (!prev.user) return prev;
      const next: AuthState = { ...prev, user: { ...prev.user, ...updates } };
      const inLocal = Boolean(localStorage.getItem("mediaflow.auth.v1"));
      writeAuth(next, inLocal ? "local" : "session");
      return next;
    });

    const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
    if (!state.token) return;
    await fetch(`${apiUrl}/api/users/me`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${state.token}`,
      },
      body: JSON.stringify(updates),
    });
  }, [state.token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      isAuthenticated: Boolean(state.token && state.user),
      login,
      logout,
      updateUser,
    }),
    [state, login, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

