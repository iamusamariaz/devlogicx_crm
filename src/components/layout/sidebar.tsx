"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Icons from "lucide-react";
import { cn } from "@/lib/utils";
import { can, ROLE_LABELS } from "@/lib/rbac";
import type { UserRole } from "@/lib/types";
import { NAV_SECTIONS } from "./nav-config";

function Icon({ name, className }: { name: string; className?: string }) {
  const Cmp = (Icons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name];
  return Cmp ? <Cmp className={className} /> : <Icons.Circle className={className} />;
}

export function Sidebar({ role, collapsed, onToggle }: { role: UserRole; collapsed: boolean; onToggle?: () => void }) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex h-full flex-col bg-sidebar text-sidebar-text transition-[width] duration-200",
        collapsed ? "w-[68px]" : "w-60"
      )}
    >
      <div className={cn("flex h-14 items-center gap-2.5 border-b border-white/5 px-4", collapsed && "justify-center px-0")}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
          D
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-white">Devlogicx</div>
            <div className="truncate text-[10px] text-sidebar-text">CRM Platform</div>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-4">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((item) => can(role, item.permission));
          if (items.length === 0) return null;
          return (
            <div key={section.title}>
              {!collapsed && (
                <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {section.title}
                </div>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
                          collapsed && "justify-center px-0",
                          active
                            ? "bg-primary text-white shadow-sm"
                            : "text-sidebar-text hover:bg-sidebar-hover hover:text-white"
                        )}
                      >
                        <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className={cn("border-t border-white/5 p-3", collapsed && "px-2")}>
        <div className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", collapsed && "justify-center px-0")}>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sidebar-hover text-[10px] font-semibold text-white">
            {ROLE_LABELS[role].slice(0, 2).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="min-w-0 text-[11px]">
              <div className="truncate font-medium text-white">{ROLE_LABELS[role]}</div>
              <div className="text-sidebar-text">Signed in</div>
            </div>
          )}
        </div>
        {onToggle && (
          <button
            onClick={onToggle}
            className="mt-2 hidden w-full items-center justify-center rounded-lg py-1.5 text-[11px] text-sidebar-text hover:bg-sidebar-hover hover:text-white lg:flex cursor-pointer"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icons.PanelLeftClose className={cn("h-3.5 w-3.5", collapsed && "rotate-180")} />
            {!collapsed && <span className="ml-1.5">Collapse</span>}
          </button>
        )}
      </div>
    </aside>
  );
}
