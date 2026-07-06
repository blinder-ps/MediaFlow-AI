import { ThemeProvider } from "next-themes";
import type { PropsWithChildren } from "react";
import { AuthProvider } from "../state/auth/AuthProvider";
import { SettingsProvider } from "../state/settings/SettingsProvider";
import { Toaster } from "../components/ui/sonner";

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <ThemeProvider attribute="class" forcedTheme="dark" enableSystem={false}>
      <AuthProvider>
        <SettingsProvider>
          {children}
          <Toaster richColors closeButton />
        </SettingsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

