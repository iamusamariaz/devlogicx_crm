"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createTask, updateTask, type TaskInput } from "@/actions/tasks";
import { TASK_STATUSES, PRIORITIES, type Project, type Profile } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function TaskForm({
  projects,
  staff,
  initial,
  taskId,
  defaultProjectId,
}: {
  projects: Pick<Project, "id" | "name">[];
  staff: Pick<Profile, "id" | "full_name">[];
  initial?: Partial<TaskInput>;
  taskId?: string;
  defaultProjectId?: string;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const input = Object.fromEntries(new FormData(e.currentTarget).entries()) as unknown as TaskInput;
    const result = taskId ? await updateTask(taskId, input) : await createTask(input);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    toast("success", taskId ? "Task updated." : "Task created.");
    router.push(taskId ? `/tasks/${taskId}` : `/tasks/${(result as { id?: string }).id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}

      <section className="grid gap-4">
        <div>
          <Label htmlFor="title">Task Title *</Label>
          <Input id="title" name="title" required defaultValue={initial?.title ?? ""} />
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" rows={4} defaultValue={initial?.description ?? ""} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="project_id">Related Project</Label>
          <Select id="project_id" name="project_id" defaultValue={initial?.project_id ?? defaultProjectId ?? ""}>
            <option value="">— None —</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="assigned_to">Assigned To</Label>
          <Select id="assigned_to" name="assigned_to" defaultValue={initial?.assigned_to ?? ""}>
            <option value="">— Unassigned —</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="recurrence">Recurring</Label>
          <Select id="recurrence" name="recurrence" defaultValue={initial?.recurrence ?? ""}>
            <option value="">Not recurring</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-5">
        <div>
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue={initial?.status ?? "todo"}>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="priority">Priority</Label>
          <Select id="priority" name="priority" defaultValue={initial?.priority ?? "medium"}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="start_date">Start Date</Label>
          <Input id="start_date" name="start_date" type="date" defaultValue={initial?.start_date ?? ""} />
        </div>
        <div>
          <Label htmlFor="due_date">Due Date</Label>
          <Input id="due_date" name="due_date" type="date" defaultValue={initial?.due_date ?? ""} />
        </div>
        <div>
          <Label htmlFor="estimated_hours">Estimated Hours</Label>
          <Input id="estimated_hours" name="estimated_hours" type="number" min="0" step="any" defaultValue={initial?.estimated_hours ?? ""} />
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={loading}>{taskId ? "Save changes" : "Create task"}</Button>
      </div>
    </form>
  );
}
