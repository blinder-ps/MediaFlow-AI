import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { motion } from "motion/react";
import { ArrowLeft, Mail } from "lucide-react";

import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 md:p-8">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="w-full max-w-md">
        <div className="mb-4">
          <Button variant="ghost" asChild className="-ml-2">
            <Link to="/login" className="flex items-center gap-2">
              <ArrowLeft className="size-4" />
              Back to login
            </Link>
          </Button>
        </div>

        <Card className="rounded-2xl shadow-xl">
          <CardHeader>
            <CardTitle>Reset your password</CardTitle>
            <CardDescription>We’ll send a reset link to your email (mock flow for now).</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-5"
              onSubmit={async (e) => {
                e.preventDefault();
                setIsLoading(true);
                try {
                  await new Promise((r) => setTimeout(r, 500));
                  toast.success("Reset link sent (demo)");
                } finally {
                  setIsLoading(false);
                }
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input id="email" type="email" className="pl-9" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Sending…" : "Send reset link"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

