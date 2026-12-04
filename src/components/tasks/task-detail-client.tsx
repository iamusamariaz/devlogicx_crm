"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Clock, Plus, Timer, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  updateTaskStatus, deleteTask, addChecklistItem, toggleChecklistItem,
  deleteChecklistItem, addTaskComment, logTime,
} from "@/actions/tasks";
import { TaskForm } from "./task-form";
import { TASK_STATUSES, type Task, type Project, type Profile } from "@/lib/types";
import { titleCase, formatDateTime, relName } from "@/lib/utils";

export function TaskDetailClient({
  task,
  projects,
  staff,
  checklist,
  comments,
  timeEntries,
  canManage,
}: {
  task: Task & { description: string | null };
  projects: Pick<Project, "id" | "name">[];
  staff: Pick<Profile, "id" | "full_name">[];
  checklist: { id: string; label: string; done: boolean }[];
  comments: { id: string; body: string; created_at: string; profiles?: { full_name: string } | null }[];
  timeEntries: { id: string; minutes: number; note: string | null; created_at: string; profiles?: { full_name: string } | null }[];
  canManage: boolean;
}) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [timeOpen, setTimeOpen] = React.useState(false);
  const [newItem, setNewItem] = React.useState("");
  const [comment, setComment] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onStatus(status: string) {
    const res = await updateTaskStatus(task.id, status);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Status updated."); router.refresh(); }
  }

  async function onAddItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newItem.trim()) return;
    setBusy(true);
    const res = await addChecklistItem(task.id, newItem.trim());
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    setNewItem("");
    router.refresh();
  }

  async function onToggleItem(itemId: string, done: boolean) {
    const res = await toggleChecklistItem(task.id, itemId, done);
    if (res?.error) toast("error", res.error);
    else router.refresh();
  }

  async function onDeleteItem(itemId: string) {
    const res = await deleteChecklistItem(task.id, itemId);
    if (res?.error) toast("error", res.error);
    else router.refresh();
  }

  async function onComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    const res = await addTaskComment(task.id, comment.trim());
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    setComment("");
    router.refresh();
  }

  async function onLogTime(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const res = await logTime(task.id, Number(fd.get("minutes")), String(fd.get("note") ?? ""));
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Time logged.");
    setTimeOpen(false);
    router.refresh();
  }

  async function onDelete() {
    setBusy(true);
    const res = await deleteTask(task.id);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    router.push("/tasks");
    router.refresh();
  }

  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={task.status} onChange={(e) => onStatus(e.target.value)} className="w-40">
          {TASK_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
        <Button variant="outline" onClick={() => setTimeOpen(true)}><Timer className="h-4 w-4" /> Log Time</Button>
        {canManage && <Button variant="outline" onClick={() => setEditOpen(true)}>Edit</Button>}
        {canManage && <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}
      </div>

      <Dialog open={timeOpen} onClose={() => setTimeOpen(false)} title="Log Time">
        <form onSubmit={onLogTime} className="space-y-4">
          <div>
            <Label htmlFor="minutes">Minutes *</Label>
            <Input id="minutes" name="minutes" type="number" min="1" required placeholder="e.g. 90" />
          </div>
          <div>
            <Label htmlFor="note">What did you work on?</Label>
            <Textarea id="note" name="note" rows={2} />
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}>Log Time</Button></div>
        </form>
      </Dialog>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit Task" wide>
        <TaskForm projects={projects} staff={staff} taskId={task.id} initial={{
          title: task.title,
          description: task.description ?? "",
          project_id: task.project_id ?? "",
          assigned_to: task.assigned_to ?? "",
          priority: task.priority,
          status: task.status,
          start_date: task.start_date ?? "",
          due_date: task.due_date ?? "",
          estimated_hours: task.estimated_hours != null ? String(task.estimated_hours) : "",
        }} />
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Task" description="This action cannot be undone.">
        <p className="mb-4 text-sm text-muted">Delete <strong>{task.title}</strong>?</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onDelete}>Delete</Button>
        </div>
      </Dialog>
    </>
  );
}

export function TaskChecklist({
  taskId,
  checklist,
}: {
  taskId: string;
  checklist: { id: string; label: string; done: boolean }[];
}) {
  const [newItem, setNewItem] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newItem.trim()) return;
    setBusy(true);
    const res = await addChecklistItem(taskId, newItem.trim());
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    setNewItem("");
    router.refresh();
  }

  async function onToggle(itemId: string, done: boolean) {
    const res = await toggleChecklistItem(taskId, itemId, done);
    if (res?.error) toast("error", res.error);
    else router.refresh();
  }

  async function onDelete(itemId: string) {
    const res = await deleteChecklistItem(taskId, itemId);
    if (res?.error) toast("error", res.error);
    else router.refresh();
  }

  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-muted">
        <span>{doneCount}/{checklist.length} completed</span>
      </div>
      <ul className="space-y-1.5">
        {checklist.map((item) => (
          <li key={item.id} className="group flex items-center gap-2 rounded-lg border border-border px-3 py-1.5">
            <input
              type="checkbox"
              checked={item.done}
              onChange={(e) => onToggle(item.id, e.target.checked)}
              className="h-3.5 w-3.5 rounded cursor-pointer"
            />
            <span className={`flex-1 text-xs ${item.done ? "line-through text-muted" : ""}`}>{item.label}</span>
            <button onClick={() => onDelete(item.id)} className="text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger cursor-pointer" aria-label="Remove item">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={onAdd} className="mt-2 flex gap-2">
        <Input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add checklist item…" className="h-8 text-xs" />
        <Button type="submit" size="sm" variant="secondary" loading={busy}><Plus className="h-3.5 w-3.5" /></Button>
      </form>
    </div>
  );
}

export function TaskComments({
  taskId,
  comments,
}: {
  taskId: string;
  comments: { id: string; body: string; created_at: string; profiles?: { full_name: string } | null }[];
}) {
  const [comment, setComment] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    const res = await addTaskComment(taskId, comment.trim());
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    setComment("");
    router.refresh();
  }

  return (
    <div>
      <ul className="mb-4 space-y-3">
        {comments.map((c) => (
          <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <div className="flex items-center justify-between text-[10px] text-muted">
              <span className="font-medium text-foreground">{relName(c.profiles, "full_name") || "Unknown"}</span>
              <span>{formatDateTime(c.created_at)}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-xs">{c.body}</p>
          </li>
        ))}
      </ul>
      <form onSubmit={onComment} className="flex gap-2">
        <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" rows={2} className="text-xs" />
        <Button type="submit" size="sm" loading={busy} className="self-end">Send</Button>
      </form>
    </div>
  );
}

export function TimeLog({
  entries,
}: {
  entries: { id: string; minutes: number; note: string | null; created_at: string; profiles?: { full_name: string } | null }[];
}) {
  const total = entries.reduce((acc, e) => acc + e.minutes, 0);
  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5 text-xs text-muted">
        <Clock className="h-3.5 w-3.5" /> Total logged: {(total / 60).toFixed(1)}h
      </div>
      <ul className="space-y-1.5">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-1.5 text-xs">
            <span>{e.note ?? "Time entry"}</span>
            <span className="text-muted">{(e.minutes / 60).toFixed(1)}h</span>
          </li>
        ))}
        {entries.length === 0 && <li className="py-2 text-center text-xs text-muted">No time logged.</li>}
      </ul>
    </div>
  );
}
