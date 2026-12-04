"use client";

import * as React from "react";
import Link from "next/link";
import { useTransition } from "react";
import { updateTaskStatus } from "@/actions/tasks";
import { StatusBadge } from "@/components/ui/badge";
import { TASK_STATUSES, type Task } from "@/lib/types";
import { formatDate, titleCase } from "@/lib/utils";

export function TaskKanban({ tasks }: { tasks: Task[] }) {
  const [items, setItems] = React.useState(tasks);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overCol, setOverCol] = React.useState<string | null>(null);
  const [, startTransition] = useTransition();

  React.useEffect(() => setItems(tasks), [tasks]);

  function onDrop(status: string) {
    setOverCol(null);
    if (!dragId) return;
    const task = items.find((t) => t.id === dragId);
    setDragId(null);
    if (!task || task.status === status) return;
    setItems((prev) => prev.map((t) => (t.id === dragId ? { ...t, status: status as Task["status"] } : t)));
    startTransition(async () => {
      await updateTaskStatus(dragId, status);
    });
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {TASK_STATUSES.map((status) => {
        const col = items.filter((t) => t.status === status);
        return (
          <div
            key={status}
            onDragOver={(e) => { e.preventDefault(); setOverCol(status); }}
            onDragLeave={() => setOverCol((c) => (c === status ? null : c))}
            onDrop={() => onDrop(status)}
            className={`w-64 shrink-0 rounded-xl border p-2 transition-colors ${
              overCol === status ? "border-primary bg-primary-soft/40" : "border-border bg-slate-50 dark:bg-slate-900/50"
            }`}
          >
            <div className="mb-2 flex items-center justify-between px-1.5 pt-1">
              <span className="text-xs font-semibold">{titleCase(status)}</span>
              <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">{col.length}</span>
            </div>
            <div className="space-y-2">
              {col.map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => setDragId(t.id)}
                  onDragEnd={() => setDragId(null)}
                  className={`rounded-lg border border-border bg-surface p-2.5 shadow-sm ${dragId === t.id ? "opacity-40" : ""} cursor-grab active:cursor-grabbing`}
                >
                  <Link href={`/tasks/${t.id}`} className="text-xs font-medium hover:text-primary">{t.title}</Link>
                  {t.projects?.name && <div className="mt-0.5 truncate text-[11px] text-muted">{t.projects.name}</div>}
                  <div className="mt-2 flex items-center justify-between">
                    <StatusBadge status={t.priority} />
                    <span className={`text-[11px] ${t.due_date && new Date(t.due_date) < new Date() && t.status !== "completed" ? "font-medium text-danger" : "text-muted"}`}>
                      {t.due_date ? formatDate(t.due_date) : "No due date"}
                    </span>
                  </div>
                </div>
              ))}
              {col.length === 0 && <div className="rounded-lg border border-dashed border-border py-6 text-center text-[11px] text-muted">Drop tasks here</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
