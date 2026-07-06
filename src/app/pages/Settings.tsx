import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { motion } from "motion/react";
import { KeyRound, User2, Webhook } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Separator } from "../components/ui/separator";
import { useAuth } from "../state/auth/AuthProvider";
import { useApi } from "../lib/useApi";

export function Settings() {
  const { state: authState, updateUser } = useAuth();
  const api = useApi();
  const [isLoading, setIsLoading] = useState(true);

  const initial = useMemo(() => {
    const fallbackEmail = authState.user?.email ?? "";
    const fallbackName = authState.user?.name ?? "";
    return {
      name: fallbackName,
      email: fallbackEmail,
      apiKey: "",
      webhookUrl: "",
    };
  }, [authState.user]);

  const [form, setForm] = useState(initial);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    (async () => {
      try {
        const rows = await api.getSettings(["integrations.apiKey", "n8n.webhookUrl"]);
        const byKey = Object.fromEntries(rows.map((r) => [r.key, r.value]));
        if (!cancelled) {
          setForm((p) => ({
            ...p,
            apiKey: typeof byKey["integrations.apiKey"] === "string" ? byKey["integrations.apiKey"] : "",
            webhookUrl: typeof byKey["n8n.webhookUrl"] === "string" ? byKey["n8n.webhookUrl"] : "",
          }));
        }
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load settings");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  const save = async () => {
    try {
      await Promise.all([
        api.setSetting("integrations.apiKey", form.apiKey.trim()),
        api.setSetting("n8n.webhookUrl", form.webhookUrl.trim()),
        updateUser({
          name: form.name.trim() || authState.user?.name,
          email: form.email.trim() || authState.user?.email,
        }),
      ]);
      toast.success("Settings saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mb-8"
      >
        <h1 className="mb-2">Settings</h1>
        <p className="text-muted-foreground text-sm">Manage your profile, integrations, and preferences.</p>
      </motion.div>

      <div className="grid grid-cols-1 gap-6">
        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row items-start gap-3">
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <User2 className="size-5 text-primary" />
            </div>
            <div className="min-w-0">
              <CardTitle>User profile</CardTitle>
              <CardDescription>Update the profile details shown across the app.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Your name"
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="you@company.com"
                  disabled={isLoading}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row items-start gap-3">
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <KeyRound className="size-5 text-primary" />
            </div>
            <div className="min-w-0">
              <CardTitle>API access</CardTitle>
              <CardDescription>Configure API key and webhook endpoints for automation.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="apiKey">API key</Label>
              <Input
                id="apiKey"
                value={form.apiKey}
                onChange={(e) => setForm((p) => ({ ...p, apiKey: e.target.value }))}
                placeholder="(optional)"
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">Stored server-side as a setting. Prefer using secret managers in production.</p>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Webhook className="size-4 text-muted-foreground" />
                <Label htmlFor="webhookUrl">Webhook URL</Label>
              </div>
              <Input
                id="webhookUrl"
                value={form.webhookUrl}
                onChange={(e) => setForm((p) => ({ ...p, webhookUrl: e.target.value }))}
                placeholder="https://your-n8n-domain/webhook/..."
                disabled={isLoading}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button variant="outline" onClick={() => setForm(initial)}>
            Reset
          </Button>
          <Button onClick={save}>Save changes</Button>
        </div>
      </div>
    </div>
  );
}

