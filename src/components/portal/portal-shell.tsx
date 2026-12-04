"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FolderKanban, Receipt, FolderOpen, LifeBuoy, User, Menu, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { signOut } from "@/actions/auth";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/portal", label: "Dashboard", icon: LayoutDashboard },
  { href: "/portal/projects", label: "Projects", icon: FolderKanban },
  { href: "/portal/invoices", label: "Invoices", icon: Receipt },
  { href: "/portal/files", label: "Files", icon: FolderOpen },
  { href: "/portal/tickets", label: "Support", icon: LifeBuoy },
  { href: "/portal/profile", label: "Profile", icon: User },
];

export function PortalShell({
  userName,
  companyName,
  children,
}: {
  userName: string;
  companyName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-sidebar text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold">D</div>
            <div>
              <div className="text-sm font-semibold leading-tight">Devlogicx CRM</div>
              <div className="text-[10px] text-slate-400 leading-tight">Client Portal{companyName ? ` · ${companyName}` : ""}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <Avatar name={userName} size="sm" />
              <span className="text-xs">{userName}</span>
            </div>
            <button className="sm:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <form action={signOut} className="hidden sm:block">
              <button className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800">Sign Out</button>
            </form>
          </div>
        </div>
        <nav className="mx-auto hidden max-w-6xl gap-1 px-4 pb-2 sm:flex">
          {LINKS.map((l) => {
            const active = l.href === "/portal" ? pathname === "/portal" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium",
                  active ? "bg-primary text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <l.icon className="h-3.5 w-3.5" />
                {l.label}
              </Link>
            );
          })}
        </nav>
        {menuOpen && (
          <nav className="border-t border-slate-800 px-4 py-2 sm:hidden">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
              >
                <l.icon className="h-4 w-4" />
                {l.label}
              </Link>
            ))}
            <form action={signOut} className="px-3 py-2">
              <button className="text-xs text-red-400">Sign Out</button>
            </form>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
