"use client";

import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { requestPasswordReset } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await requestPasswordReset(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) setError(result.error);
    if (result?.success) setSent(result.success);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-lg font-semibold">Reset your password</h1>
          <p className="mt-1 text-sm text-muted">Enter your email and we&apos;ll send you a reset link.</p>
        </div>
        <form onSubmit={onSubmit} className="rounded-xl border border-border bg-surface p-6 shadow-sm">
          {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
          {sent && (
            <div className="mb-4 flex items-start gap-2 rounded-lg bg-green-50 px-3 py-2 text-xs text-green-700 dark:bg-green-950 dark:text-green-300">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {sent}
            </div>
          )}
          <div className="mb-4">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required placeholder="you@devlogicx.com" />
          </div>
          <Button type="submit" className="w-full" loading={loading}>Send reset link</Button>
          <p className="mt-4 text-center text-xs text-muted">
            <a href="/login" className="hover:text-primary">Back to sign in</a>
          </p>
        </form>
      </div>
    </div>
  );
}
