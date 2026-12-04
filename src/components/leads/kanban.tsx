"use client";

import * as React from "react";
import Link from "next/link";
import { useTransition } from "react";
import { updateLeadStatus } from "@/actions/leads";
import { StatusBadge } from "@/components/ui/badge";
import { LEAD_STATUSES, type Lead } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function LeadKanban({ leads, canManage }: { leads: Lead[]; canManage: boolean }) {
  const [items, setItems] = React.useState(leads);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overCol, setOverCol] = React.useState<string | null>(null);
  const [, startTransition] = useTransition();

  React.useEffect(() => setItems(leads), [leads]);

  function onDrop(status: string) {
    setOverCol(null);
    if (!dragId) return;
    const lead = items.find((l) => l.id === dragId);
    setDragId(null);
    if (!lead || lead.status === status || !canManage) return;
    setItems((prev) => prev.map((l) => (l.id === dragId ? { ...l, status: status as Lead["status"] } : l)));
    startTransition(async () => {
      await updateLeadStatus(dragId, status);
    });
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {LEAD_STATUSES.map((status) => {
        const colLeads = items.filter((l) => l.status === status);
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
              <span className="rounded-full bg-slate-200 px-1.5 text-[10px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                {colLeads.length}
              </span>
            </div>
            <div className="space-y-2">
              {colLeads.map((lead) => (
                <div
                  key={lead.id}
                  draggable={canManage}
                  onDragStart={() => setDragId(lead.id)}
                  onDragEnd={() => setDragId(null)}
                  className={`rounded-lg border border-border bg-surface p-2.5 shadow-sm transition-opacity ${
                    dragId === lead.id ? "opacity-40" : ""
                  } ${canManage ? "cursor-grab active:cursor-grabbing" : ""}`}
                >
                  <Link href={`/leads/${lead.id}`} className="text-xs font-medium hover:text-primary">
                    {lead.contact_person}
                  </Link>
                  {lead.company_name && <div className="mt-0.5 truncate text-[11px] text-muted">{lead.company_name}</div>}
                  <div className="mt-2 flex items-center justify-between">
                    <StatusBadge status={lead.priority} />
                    {lead.expected_value != null && (
                      <span className="text-[11px] font-medium text-muted">${Number(lead.expected_value).toLocaleString()}</span>
                    )}
                  </div>
                </div>
              ))}
              {colLeads.length === 0 && (
                <div className="rounded-lg border border-dashed border-border py-6 text-center text-[11px] text-muted">
                  Drop leads here
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
