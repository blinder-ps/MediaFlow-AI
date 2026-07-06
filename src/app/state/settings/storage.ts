import type { SettingsState } from "./types";

const KEY = "mediaflow.settings.v1";

export const DEFAULT_SETTINGS: SettingsState = {
  profile: {
    name: "Admin User",
    email: "admin@mediahub.local",
  },
  integrations: {
    apiKey: "",
    webhookUrl: "",
  },
};

export function readSettings(): SettingsState {
  const raw = localStorage.getItem(KEY);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as SettingsState;
    return {
      profile: { ...DEFAULT_SETTINGS.profile, ...parsed.profile },
      integrations: { ...DEFAULT_SETTINGS.integrations, ...parsed.integrations },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function writeSettings(next: SettingsState) {
  localStorage.setItem(KEY, JSON.stringify(next));
}

