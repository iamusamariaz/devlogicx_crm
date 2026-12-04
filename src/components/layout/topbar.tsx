"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { GlobalSearch } from "./global-search";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";
import type { UserRole } from "@/lib/types";

const CRUMB_LABELS: Record<string, string> = {
  dashboard: "Dashboard", leads: "Leads", clients: "Clients", projects: "Projects",
  tasks: "Tasks", proposals: "Proposals", invoices: "Invoices", expenses: "Expenses",
  team: "Team", calendar: "Calendar", files: "Files", tickets: "Tickets",
  reports: "Reports", settings: "Settings", notifications: "Notifications", portal: "Client Portal",
};

export function Topbar({
  name,
  email,
  role,
  avatarUrl,
  onMenu,
}: {
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  onMenu: () => void;
}) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const isNew = segments.length === 2 && segments[1] === "new";

  const quickActions = [
    { label: "Add Lead", href: "/leads/new", icon: "lead" },
    { label: "Add Client", href: "/clients/new", icon: "client" },
    { label: "Create Project", href: "/projects/new", icon: "project" },
    { label: "Create Task", href: "/tasks/new", icon: "task" },
    { label: "Create Invoice", href: "/invoices/new", icon: "invoice" },
    { label: "Create Proposal", href: "/proposals/new", icon: "proposal" },
    { label: "Schedule Meeting", href: "/calendar/new", icon: "meeting" },
  ];

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 shadow-sm">
      <button
        onClick={onMenu}
        className="rounded-lg p-2 text-muted hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden cursor-pointer"
        aria-label="Open menu"
      >
        <Menu className="h-4 w-4" />
      </button>

      <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-xs text-muted md:flex">
        {segments.map((seg, i) => (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3" />}
            <Link href={`/${segments.slice(0, i + 1).join("/")}`} className="capitalize hover:text-foreground">
              {CRUMB_LABELS[seg] ?? (isNew && i === 1 ? "New" : seg.length > 20 ? "Details" : seg)}
            </Link>
          </span>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <Link
          href="/leads/new"
          className="hidden items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-white shadow-sm hover:bg-primary-hover sm:inline-flex cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> New Lead
        </Link>
        <GlobalSearch quickActions={quickActions} />
        <ThemeToggle />
        <NotificationBell />
        <UserMenu name={name} email={email} role={role} avatarUrl={avatarUrl} />
      </div>
    </header>
  );
}
