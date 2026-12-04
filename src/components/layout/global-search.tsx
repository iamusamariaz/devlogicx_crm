"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, FilePlus2, Receipt, FolderKanban, CheckSquare, CalendarPlus, Building2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchResults {
  leads: { id: string; label: string }[];
  clients: { id: string; label: string }[];
  projects: { id: string; label: string }[];
  tasks: { id: string; label: string }[];
  invoices: { id: string; label: string }[];
  proposals: { id: string; label: string }[];
  team: { id: string; label: string }[];
  tickets: { id: string; label: string }[];
}

const EMPTY: SearchResults = { leads: [], clients: [], projects: [], tasks: [], invoices: [], proposals: [], team: [], tickets: [] };

const GROUPS: { key: keyof SearchResults; label: string; href: (id: string) => string }[] = [
  { key: "leads", label: "Leads", href: (id) => `/leads/${id}` },
  { key: "clients", label: "Clients", href: (id) => `/clients/${id}` },
  { key: "projects", label: "Projects", href: (id) => `/projects/${id}` },
  { key: "tasks", label: "Tasks", href: (id) => `/tasks?q=${id}` },
  { key: "invoices", label: "Invoices", href: (id) => `/invoices/${id}` },
  { key: "proposals", label: "Proposals", href: (id) => `/proposals/${id}` },
  { key: "team", label: "Team", href: (id) => `/team?q=${id}` },
  { key: "tickets", label: "Tickets", href: (id) => `/tickets/${id}` },
];

export function GlobalSearch({ quickActions }: { quickActions: { label: string; href: string; icon: string }[] }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResults>(EMPTY);
  const [loading, setLoading] = React.useState(false);
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else {
      setQuery("");
      setResults(EMPTY);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults(EMPTY);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) setResults(await res.json());
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, open]);

  const actionIcons: Record<string, React.ReactNode> = {
    lead: <Plus className="h-3.5 w-3.5" />,
    client: <Building2 className="h-3.5 w-3.5" />,
    project: <FolderKanban className="h-3.5 w-3.5" />,
    task: <CheckSquare className="h-3.5 w-3.5" />,
    invoice: <Receipt className="h-3.5 w-3.5" />,
    proposal: <FilePlus2 className="h-3.5 w-3.5" />,
    meeting: <CalendarPlus className="h-3.5 w-3.5" />,
  };

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  const hasResults = GROUPS.some((g) => results[g.key].length > 0);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs text-muted shadow-sm transition-colors hover:border-slate-300 md:w-64 cursor-pointer"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">Search everything…</span>
        <kbd className="hidden rounded border border-border bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium dark:bg-slate-800 md:inline">⌘K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh]" onMouseDown={() => setOpen(false)}>
          <div className="animate-fade-in w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-border px-4">
              <Search className="h-4 w-4 text-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search leads, clients, projects, invoices…"
                className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
              />
              {loading && <div className="skeleton h-3 w-3 rounded-full" />}
            </div>

            <div className="max-h-[50vh] overflow-y-auto p-2">
              <div className="mb-2 flex flex-wrap gap-1.5 px-1">
                {quickActions.map((a) => (
                  <button
                    key={a.href}
                    onClick={() => go(a.href)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted transition-colors hover:border-primary hover:text-primary cursor-pointer"
                  >
                    {actionIcons[a.icon]}
                    {a.label}
                  </button>
                ))}
              </div>

              {query.trim().length >= 2 && !hasResults && !loading && (
                <div className="px-3 py-8 text-center text-xs text-muted">No results for “{query}”</div>
              )}

              {GROUPS.map((g) =>
                results[g.key].length > 0 ? (
                  <div key={g.key} className="mb-2">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{g.label}</div>
                    {results[g.key].map((r) => (
                      <button
                        key={r.id}
                        onClick={() => go(g.href(r.id))}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <span className="truncate">{r.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
