"use client";

import * as React from "react";
import Link from "next/link";
import { useTransition } from "react";
import { updateProjectStatus } from "@/actions/projects";
import { StatusBadge } from "@/components/ui/badge";
import { PROJECT_STATUSES, type Project } from "@/lib/types";
import { formatDate, titleCase } from "@/lib/utils";

export function ProjectKanban({ projects, canManage }: { projects: Project[]; canManage: boolean }) {
  const [items, setItems] = React.useState(projects);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overCol, setOverCol] = React.useState<string | null>(null);
  const [, startTransition] = useTransition();

  React.useEffect(() => setItems(projects), [projects]);

  function onDrop(status: string) {
    setOverCol(null);
    if (!dragId) return;
    const project = items.find((p) => p.id === dragId);
    setDragId(null);
    if (!project || project.status === status || !canManage) return;
    setItems((prev) => prev.map((p) => (p.id === dragId ? { ...p, status: status as Project["status"] } : p)));
    startTransition(async () => {
      await updateProjectStatus(dragId, status);
    });
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {PROJECT_STATUSES.map((status) => {
        const col = items.filter((p) => p.status === status);
        return (
          <div
            key={status}
            onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
            onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
            onDrop={() => onDrop(status)}
            className={`w-72 shrink-0 rounded-xl border p-2 transition-colors ${
              overCol === status ? "border-primary bg-primary-soft/40" : "border-border bg-slate-50 dark:bg-slate-900/50"
            }`}
          >
            <div className="mb-2 flex items-center justify-between px-1.5 pt-1">
              <span className="text-xs font-semibold">{titleCase(status)}</span>
              <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">{col.length}</span>
            </div>
            <div className="space-y-2">
              {col.map((p) => (
                <div
                  key={p.id}
                  draggable={canManage}
                  onDragStart={() => setDragId(p.id)}
                  onDragEnd={() => setDragId(null)}
                  className={`rounded-lg border border-border bg-surface p-3 shadow-sm ${dragId === p.id ? "opacity-40" : ""} ${canManage ? "cursor-grab active:cursor-grabbing" : ""}`}
                >
                  <Link href={`/projects/${p.id}`} className="text-xs font-medium hover:text-primary">{p.name}</Link>
                  {p.clients?.name && <div className="mt-0.5 truncate text-[11px] text-muted">{p.clients.name}</div>}
                  <div className="mt-2 flex items-center justify-between">
                    <StatusBadge status={p.priority} />
                    <span className="text-[11px] text-muted">{p.deadline ? formatDate(p.deadline) : "No deadline"}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${p.progress}%` }} />
                  </div>
                </div>
              ))}
              {col.length === 0 && <div className="rounded-lg border border-dashed border-border py-6 text-center text-[11px] text-muted">Drop projects here</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
