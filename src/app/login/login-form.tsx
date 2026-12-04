"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { signIn } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export function LoginForm() {
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const result = await signIn(fd);
    setLoading(false);
    if (result?.error) setError(result.error);
    else if (result && !("success" in result)) return;
  }

  return (
    <form onSubmit={onSubmit} className="rounded-xl border border-border bg-surface p-6 shadow-sm" ref={formRef}>
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}
      <div className="mb-4">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" placeholder="you@devlogicx.com" required autoComplete="email" />
      </div>
      <div className="mb-6">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" required autoComplete="current-password" />
      </div>
      <Button type="submit" className="w-full" loading={loading}>
        Sign in
      </Button>
      <p className="mt-4 text-center text-xs text-muted">
        <a href="/forgot-password" className="hover:text-primary">Forgot your password?</a>
      </p>
    </form>
  );
}
