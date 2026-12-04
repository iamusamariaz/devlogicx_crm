"use client";

import * as React from "react";
import Link from "next/link";
import { LogOut, Settings, UserRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ROLE_LABELS } from "@/lib/rbac";
import type { UserRole } from "@/lib/types";
import { signOut } from "@/actions/auth";

export function UserMenu({ name, email, role, avatarUrl }: { name: string; email: string; role: UserRole; avatarUrl: string | null }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        aria-label="Account menu"
      >
        <Avatar name={name} src={avatarUrl} size="sm" />
        <div className="hidden text-left sm:block">
          <div className="max-w-[120px] truncate text-xs font-medium leading-tight">{name}</div>
          <div className="text-[10px] leading-tight text-muted">{ROLE_LABELS[role]}</div>
        </div>
      </button>

      {open && (
        <div className="animate-fade-in absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
          <div className="border-b border-border px-4 py-3">
            <div className="truncate text-xs font-semibold">{name}</div>
            <div className="truncate text-[11px] text-muted">{email}</div>
          </div>
          <div className="p-1.5">
            <Link
              href="/settings?tab=profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <UserRound className="h-3.5 w-3.5" /> Profile settings
            </Link>
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Settings className="h-3.5 w-3.5" /> Account settings
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs text-danger hover:bg-red-50 dark:hover:bg-red-950 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
