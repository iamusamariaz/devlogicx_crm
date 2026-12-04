"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import {
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  type CalendarEventInput,
} from "@/actions/calendar";
import { cn, formatDateTime, titleCase } from "@/lib/utils";

export interface CalendarEventRow {
  id: string;
  title: string;
  type: string;
  description: string | null;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  assigned_to: string | null;
  client_id: string | null;
  project_id: string | null;
  lead_id: string | null;
  client_name: string | null;
  project_name: string | null;
  lead_company: string | null;
  assigned_name: string | null;
}

export interface RefOption {
  id: string;
  label: string;
}

const TYPE_COLORS: Record<string, string> = {
  follow_up: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  meeting: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  deadline: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  task_due: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  proposal_expiry: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  invoice_due: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  other: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const VIEW_OPTIONS = [
  { key: "month", label: "Month" },
  { key: "week", label: "Week" },
  { key: "day", label: "Day" },
  { key: "agenda", label: "Agenda" },
] as const;

type ViewKey = (typeof VIEW_OPTIONS)[number]["key"];

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fmtDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function CalendarBoard({
  events,
  clients,
  projects,
  leads,
  members,
  canManage,
}: {
  events: CalendarEventRow[];
  clients: RefOption[];
  projects: RefOption[];
  leads: RefOption[];
  members: RefOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [view, setView] = React.useState<ViewKey>("month");
  const [cursor, setCursor] = React.useState(() => new Date());
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CalendarEventRow | null>(null);
  const [prefillDate, setPrefillDate] = React.useState<string | null>(null);

  const byDay = React.useMemo(() => {
    const map = new Map<string, CalendarEventRow[]>();
    for (const e of events) {
      const key = fmtDay(new Date(e.start_at));
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.start_at.localeCompare(b.start_at));
    return map;
  }, [events]);

  function openCreate(day?: Date) {
    setEditing(null);
    setPrefillDate(day ? toLocalInput(new Date(day.setHours(9, 0, 0, 0))) : null);
    setDialogOpen(true);
  }
  function openEdit(e: CalendarEventRow) {
    if (!canManage) return;
    setEditing(e);
    setPrefillDate(null);
    setDialogOpen(true);
  }

  async function onDelete(id: string) {
    if (!window.confirm("Delete this event?")) return;
    const result = await deleteCalendarEvent(id);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", "Event deleted.");
    setDialogOpen(false);
    router.refresh();
  }

  const monthLabel = cursor.toLocaleString("en-US", { month: "long", year: "numeric" });

  function shift(dir: number) {
    const next = new Date(cursor);
    if (view === "month") next.setMonth(next.getMonth() + dir);
    else if (view === "week") next.setDate(next.getDate() + 7 * dir);
    else if (view === "day") next.setDate(next.getDate() + dir);
    setCursor(next);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="outline" className="!px-2 !py-1 !text-xs" onClick={() => shift(-1)}>←</Button>
          <Button variant="outline" className="!px-2 !py-1 !text-xs" onClick={() => setCursor(new Date())}>Today</Button>
          <Button variant="outline" className="!px-2 !py-1 !text-xs" onClick={() => shift(1)}>→</Button>
          <span className="ml-2 text-sm font-semibold">{monthLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border p-0.5">
            {VIEW_OPTIONS.map((v) => (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium",
                  view === v.key ? "bg-primary text-white" : "text-muted hover:text-foreground"
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
          {canManage && <Button onClick={() => openCreate()}>New Event</Button>}
        </div>
      </div>

      {view === "month" && (
        <MonthView cursor={cursor} byDay={byDay} onDayClick={openCreate} onEventClick={openEdit} />
      )}
      {view === "week" && <WeekView cursor={cursor} byDay={byDay} onEventClick={openEdit} />}
      {view === "day" && <DayView cursor={cursor} byDay={byDay} onEventClick={openEdit} />}
      {view === "agenda" && <AgendaView byDay={byDay} onEventClick={openEdit} />}

      <EventDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        event={editing}
        prefillStart={prefillDate}
        clients={clients}
        projects={projects}
        leads={leads}
        members={members}
        onDelete={onDelete}
      />
    </div>
  );
}

function EventPill({ e, onClick }: { e: CalendarEventRow; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      title={`${e.title} — ${formatDateTime(e.start_at)}`}
      className={cn(
        "w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium",
        TYPE_COLORS[e.type] ?? TYPE_COLORS.other,
        onClick && "hover:opacity-80"
      )}
    >
      {e.all_day ? "" : `${new Date(e.start_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} `}
      {e.title}
    </button>
  );
}

function MonthView({
  cursor,
  byDay,
  onDayClick,
  onEventClick,
}: {
  cursor: Date;
  byDay: Map<string, CalendarEventRow[]>;
  onDayClick: (d: Date) => void;
  onEventClick: (e: CalendarEventRow) => void;
}) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  const todayKey = fmtDay(new Date());

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      <div className="grid grid-cols-7 border-b border-border bg-slate-50 text-center text-[11px] font-medium text-muted dark:bg-slate-900">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="px-1 py-2">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const key = fmtDay(d);
          const isCurrentMonth = d.getMonth() === month;
          const isToday = key === todayKey;
          const dayEvents = byDay.get(key) ?? [];
          return (
            <div
              key={i}
              onClick={() => onDayClick(d)}
              className={cn(
                "min-h-24 cursor-pointer border-b border-r border-border p-1.5 last:border-r-0 hover:bg-slate-50 dark:hover:bg-slate-900/60",
                !isCurrentMonth && "bg-slate-50/50 text-muted dark:bg-slate-900/30",
                (i + 1) % 7 === 0 && "border-r-0"
              )}
            >
              <div className={cn("mb-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-medium", isToday && "bg-primary text-white")}>
                {d.getDate()}
              </div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 3).map((e) => <EventPill key={e.id} e={e} onClick={() => onEventClick(e)} />)}
                {dayEvents.length > 3 && <div className="text-[10px] text-muted">+{dayEvents.length - 3} more</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekView({
  cursor,
  byDay,
  onEventClick,
}: {
  cursor: Date;
  byDay: Map<string, CalendarEventRow[]>;
  onEventClick: (e: CalendarEventRow) => void;
}) {
  const start = new Date(cursor);
  start.setDate(cursor.getDate() - cursor.getDay());
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push(d);
  }
  const todayKey = fmtDay(new Date());

  return (
    <div className="grid gap-2 sm:grid-cols-7">
      {days.map((d) => {
        const key = fmtDay(d);
        const dayEvents = byDay.get(key) ?? [];
        return (
          <div key={key} className={cn("rounded-lg border border-border bg-surface p-2 shadow-sm", key === todayKey && "ring-1 ring-primary")}>
            <div className="mb-2 text-center">
              <div className="text-[10px] uppercase text-muted">{d.toLocaleString("en-US", { weekday: "short" })}</div>
              <div className="text-sm font-semibold">{d.getDate()}</div>
            </div>
            <div className="space-y-1">
              {dayEvents.length === 0 ? <div className="py-4 text-center text-[10px] text-muted">—</div> : dayEvents.map((e) => <EventPill key={e.id} e={e} onClick={() => onEventClick(e)} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DayView({
  cursor,
  byDay,
  onEventClick,
}: {
  cursor: Date;
  byDay: Map<string, CalendarEventRow[]>;
  onEventClick: (e: CalendarEventRow) => void;
}) {
  const key = fmtDay(cursor);
  const dayEvents = byDay.get(key) ?? [];
  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold">
        {cursor.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
      </h3>
      {dayEvents.length === 0 ? (
        <p className="py-8 text-center text-xs text-muted">No events scheduled for this day.</p>
      ) : (
        <div className="space-y-2">
          {dayEvents.map((e) => (
            <button key={e.id} onClick={() => onEventClick(e)} className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-900">
              <Badge className={cn("shrink-0", TYPE_COLORS[e.type])}>{titleCase(e.type)}</Badge>
              <div className="min-w-0">
                <div className="truncate text-xs font-medium">{e.title}</div>
                <div className="text-[11px] text-muted">
                  {e.all_day ? "All day" : formatDateTime(e.start_at)}
                  {e.client_name ? ` · ${e.client_name}` : e.project_name ? ` · ${e.project_name}` : e.lead_company ? ` · ${e.lead_company}` : ""}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AgendaView({
  byDay,
  onEventClick,
}: {
  byDay: Map<string, CalendarEventRow[]>;
  onEventClick: (e: CalendarEventRow) => void;
}) {
  const upcoming = [...byDay.entries()]
    .filter(([day]) => day >= fmtDay(new Date()))
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 30);

  if (upcoming.length === 0) return <p className="py-12 text-center text-xs text-muted">No upcoming events.</p>;

  return (
    <div className="space-y-4">
      {upcoming.map(([day, list]) => (
        <div key={day}>
          <div className="mb-1.5 text-xs font-semibold text-muted">
            {new Date(`${day}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
          </div>
          <div className="space-y-1.5">
            {list.map((e) => (
              <button key={e.id} onClick={() => onEventClick(e)} className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-2.5 text-left shadow-sm hover:bg-slate-50 dark:hover:bg-slate-900">
                <Badge className={cn("shrink-0", TYPE_COLORS[e.type])}>{titleCase(e.type)}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium">{e.title}</div>
                  <div className="text-[11px] text-muted">{e.all_day ? "All day" : formatDateTime(e.start_at)}</div>
                </div>
                {e.assigned_name && <span className="shrink-0 text-[11px] text-muted">{e.assigned_name}</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function EventDialog({
  open,
  onClose,
  event,
  prefillStart,
  clients,
  projects,
  leads,
  members,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  event: CalendarEventRow | null;
  prefillStart: string | null;
  clients: RefOption[];
  projects: RefOption[];
  leads: RefOption[];
  members: RefOption[];
  onDelete: (id: string) => void;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const input: CalendarEventInput = {
      title: String(fd.get("title") ?? ""),
      type: String(fd.get("type") ?? "other"),
      description: String(fd.get("description") ?? ""),
      start_at: String(fd.get("start_at") ?? ""),
      end_at: String(fd.get("end_at") ?? ""),
      all_day: fd.get("all_day") === "on",
      assigned_to: String(fd.get("assigned_to") ?? ""),
      client_id: String(fd.get("client_id") ?? ""),
      project_id: String(fd.get("project_id") ?? ""),
      lead_id: String(fd.get("lead_id") ?? ""),
    };
    const result = event ? await updateCalendarEvent(event.id, input) : await createCalendarEvent(input);
    setLoading(false);
    if (result?.error) { setError(result.error); return; }
    toast("success", result?.success ?? "Saved.");
    onClose();
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={event ? "Edit Event" : "New Event"}
      description={event ? undefined : "Schedule a follow-up, meeting, deadline or reminder."}
      wide
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="ev-title">Title *</Label>
            <Input id="ev-title" name="title" required defaultValue={event?.title ?? ""} placeholder="e.g. Follow-up call with Acme" />
          </div>
          <div>
            <Label htmlFor="ev-type">Type</Label>
            <Select id="ev-type" name="type" defaultValue={event?.type ?? "follow_up"}>
              <option value="follow_up">Follow-up</option>
              <option value="meeting">Meeting</option>
              <option value="deadline">Deadline</option>
              <option value="task_due">Task Due</option>
              <option value="proposal_expiry">Proposal Expiry</option>
              <option value="invoice_due">Invoice Due</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="ev-assigned">Assigned To</Label>
            <Select id="ev-assigned" name="assigned_to" defaultValue={event?.assigned_to ?? ""}>
              <option value="">— Me / Unassigned —</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="ev-start">Start *</Label>
            <Input id="ev-start" name="start_at" type="datetime-local" required defaultValue={event ? toLocalInput(new Date(event.start_at)) : (prefillStart ?? "")} />
          </div>
          <div>
            <Label htmlFor="ev-end">End</Label>
            <Input id="ev-end" name="end_at" type="datetime-local" defaultValue={event?.end_at ? toLocalInput(new Date(event.end_at)) : ""} />
          </div>
          <div>
            <Label htmlFor="ev-client">Client</Label>
            <Select id="ev-client" name="client_id" defaultValue={event?.client_id ?? ""}>
              <option value="">— None —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="ev-project">Project</Label>
            <Select id="ev-project" name="project_id" defaultValue={event?.project_id ?? ""}>
              <option value="">— None —</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="ev-lead">Lead</Label>
            <Select id="ev-lead" name="lead_id" defaultValue={event?.lead_id ?? ""}>
              <option value="">— None —</option>
              {leads.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </Select>
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" name="all_day" defaultChecked={event?.all_day ?? false} className="h-4 w-4 rounded border-border" />
              All day
            </label>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="ev-desc">Description</Label>
            <Textarea id="ev-desc" name="description" rows={3} defaultValue={event?.description ?? ""} />
          </div>
        </div>
        <div className="flex justify-between gap-2">
          {event ? (
            <Button type="button" variant="danger" onClick={() => onDelete(event.id)}>Delete</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Saving..." : event ? "Save Changes" : "Create Event"}</Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
