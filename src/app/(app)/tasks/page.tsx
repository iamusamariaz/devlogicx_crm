import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { TaskKanban } from "@/components/tasks/task-kanban";
import { TASK_STATUSES, type Task } from "@/lib/types";
import { formatDate, titleCase } from "@/lib/utils";

export const metadata = { title: "Tasks" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; mine?: string; view?: string; page?: string }>;
}) {
  const session = await requirePermission("tasks.view");
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, Number(sp.page ?? 1));

  let query = supabase
    .from("tasks")
    .select("*, projects(name), profiles!tasks_assigned_to_fkey(full_name, avatar_url)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (sp.q) query = query.ilike("title", `%${sp.q}%`);
  if (sp.status) query = query.eq("status", sp.status);
  if (sp.mine === "1") query = query.eq("assigned_to", session.userId);

  const [{ data: tasks, count }, { data: kanbanTasks }] = await Promise.all([
    query,
    sp.view === "kanban"
      ? supabase.from("tasks").select("*, projects(name)").order("created_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] }),
  ]);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader
        title="Tasks"
        description={`${total} task${total === 1 ? "" : "s"}`}
        actions={<Link href="/tasks/new"><Button><Plus className="h-4 w-4" /> Create Task</Button></Link>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap items-center gap-2">
          <Input name="q" placeholder="Search tasks…" defaultValue={sp.q} className="w-56" />
          <Select name="status" defaultValue={sp.status ?? ""} className="w-36">
            <option value="">All statuses</option>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <label className="inline-flex items-center gap-1.5 text-xs text-muted">
            <input type="checkbox" name="mine" value="1" defaultChecked={sp.mine === "1"} className="rounded border-border" />
            Only my tasks
          </label>
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <Button type="submit" variant="secondary">Filter</Button>
          {(sp.q || sp.status || sp.mine) && <Link href="/tasks" className="text-xs text-muted hover:text-foreground">Clear</Link>}
        </form>
        <div className="ml-auto flex rounded-lg border border-border p-0.5">
          <Link href={`/tasks${sp.mine === "1" ? "?mine=1" : ""}`} className={`rounded-md px-3 py-1.5 text-xs font-medium ${sp.view !== "kanban" ? "bg-primary text-white" : "text-muted"}`}>Table</Link>
          <Link href={`/tasks?view=kanban${sp.mine === "1" ? "&mine=1" : ""}`} className={`rounded-md px-3 py-1.5 text-xs font-medium ${sp.view === "kanban" ? "bg-primary text-white" : "text-muted"}`}>Kanban</Link>
        </div>
      </div>

      {sp.view === "kanban" ? (
        <TaskKanban tasks={(kanbanTasks ?? []) as unknown as Task[]} />
      ) : (tasks ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No tasks found" description={sp.q || sp.status ? "Try adjusting your filters." : "Create a task or assign one from a project."} />
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-surface shadow-sm">
            <Table>
              <THead>
                <TR><TH>Task</TH><TH>Project</TH><TH>Assignee</TH><TH>Priority</TH><TH>Status</TH><TH>Due Date</TH></TR>
              </THead>
              <TBody>
                {(tasks ?? []).map((t) => {
                  const task = t as unknown as Task;
                  const overdue = task.due_date && task.due_date < today && task.status !== "completed";
                  return (
                    <TR key={task.id}>
                      <TD><Link href={`/tasks/${task.id}`} className="font-medium hover:text-primary">{task.title}</Link></TD>
                      <TD className="text-xs">{task.projects?.name ?? "—"}</TD>
                      <TD className="text-xs">{task.profiles?.full_name ?? "Unassigned"}</TD>
                      <TD><StatusBadge status={task.priority} /></TD>
                      <TD><StatusBadge status={task.status} /></TD>
                      <TD className={`text-xs ${overdue ? "font-medium text-danger" : ""}`}>{formatDate(task.due_date)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted">
              <span>Page {page} of {totalPages} · {total} tasks</span>
              <div className="flex gap-2">
                {page > 1 && <Link href={`/tasks?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page - 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Previous</Link>}
                {page < totalPages && <Link href={`/tasks?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page + 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Next</Link>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
