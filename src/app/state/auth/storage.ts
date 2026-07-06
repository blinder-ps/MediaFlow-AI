import type { AuthState } from "./types";

const LS_KEY = "mediaflow.auth.v1";
const SS_KEY = "mediaflow.auth.v1";

function safeParse(json: string | null): AuthState | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as AuthState;
  } catch {
    return null;
  }
}

export function readAuth(): AuthState | null {
  return safeParse(localStorage.getItem(LS_KEY)) ?? safeParse(sessionStorage.getItem(SS_KEY));
}

export function writeAuth(state: AuthState, persist: "local" | "session") {
  if (persist === "local") {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
    sessionStorage.removeItem(SS_KEY);
  } else {
    sessionStorage.setItem(SS_KEY, JSON.stringify(state));
    localStorage.removeItem(LS_KEY);
  }
}

export function clearAuth() {
  localStorage.removeItem(LS_KEY);
  sessionStorage.removeItem(SS_KEY);
}

