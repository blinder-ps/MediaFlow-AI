import type { PropsWithChildren } from "react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { readSettings, writeSettings } from "./storage";
import type { SettingsState } from "./types";

type SettingsContextValue = {
  settings: SettingsState;
  setSettings: (next: SettingsState) => void;
  updateSettings: (updater: (prev: SettingsState) => SettingsState) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: PropsWithChildren) {
  const [settings, setSettingsState] = useState<SettingsState>(() => readSettings());

  const setSettings = useCallback((next: SettingsState) => {
    setSettingsState(next);
    writeSettings(next);
  }, []);

  const updateSettings = useCallback((updater: (prev: SettingsState) => SettingsState) => {
    setSettingsState((prev) => {
      const next = updater(prev);
      writeSettings(next);
      return next;
    });
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, setSettings, updateSettings }),
    [settings, setSettings, updateSettings]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}

