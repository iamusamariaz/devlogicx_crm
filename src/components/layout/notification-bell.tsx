"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";

interface Notification {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  created_at: string;
}

export function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<Notification[]>([]);
  const [loading, setLoading] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const unread = items.filter((n) => !n.read).length;

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) setItems(await res.json());
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    load();
    const interval = setInterval(load, 60000);
    return () => clearInterval(interval);
  }, []);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function markAllRead() {
    await fetch("/api/notifications", { method: "POST" });
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-lg p-2 text-muted transition-colors hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800 cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-fade-in absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-xs font-semibold">Notifications</span>
            {unread > 0 && (
              <button onClick={markAllRead} className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline cursor-pointer">
                <CheckCheck className="h-3 w-3" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading && items.length === 0 && (
              <div className="space-y-2 p-3">
                {[0, 1, 2].map((i) => <div key={i} className="skeleton h-10" />)}
              </div>
            )}
            {!loading && items.length === 0 && (
              <div className="px-4 py-10 text-center text-xs text-muted">You&apos;re all caught up 🎉</div>
            )}
            {items.slice(0, 15).map((n) => (
              <Link
                key={n.id}
                href={n.link ?? "#"}
                onClick={() => setOpen(false)}
                className={`block border-b border-border px-4 py-2.5 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800 ${!n.read ? "bg-primary-soft/40" : ""}`}
              >
                <div className="text-xs font-medium">{n.title}</div>
                {n.body && <div className="mt-0.5 line-clamp-2 text-[11px] text-muted">{n.body}</div>}
                <div className="mt-0.5 text-[10px] text-muted">{new Date(n.created_at).toLocaleString()}</div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
