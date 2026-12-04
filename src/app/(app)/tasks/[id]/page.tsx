import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/avatar";
import { TaskDetailClient, TaskChecklist, TaskComments, TimeLog } from "@/components/tasks/task-detail-client";
import type { Task, Project, Profile } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("tasks.view");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: task }, { data: checklist }, { data: comments }, { data: timeEntries }, { data: projects }, { data: staff }] = await Promise.all([
    supabase.from("tasks").select("*, projects(name), profiles!tasks_assigned_to_fkey(full_name, avatar_url)").eq("id", id).maybeSingle(),
    supabase.from("task_checklist_items").select("*").eq("task_id", id).order("position"),
    supabase.from("task_comments").select("*, profiles(full_name)").eq("task_id", id).order("created_at"),
    supabase.from("time_entries").select("*, profiles(full_name)").eq("task_id", id).order("created_at", { ascending: false }),
    supabase.from("projects").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").neq("role", "client").eq("is_active", true).order("full_name"),
  ]);

  if (!task) notFound();
  const t = task as unknown as Task & { description: string | null };

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/tasks" className="mb-4 inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to tasks
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{t.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            {t.projects?.name && (
              <Link href={`/projects/${t.project_id}`} className="font-medium hover:text-primary">{t.projects.name}</Link>
            )}
            <StatusBadge status={t.priority} />
            <StatusBadge status={t.status} />
            {t.due_date && <span>Due {formatDate(t.due_date)}</span>}
            {t.profiles && (
              <span className="inline-flex items-center gap-1.5">
                <Avatar name={t.profiles.full_name ?? ""} size="sm" /> {t.profiles.full_name}
              </span>
            )}
          </div>
        </div>
        <TaskDetailClient
          task={t}
          projects={(projects ?? []) as Pick<Project, "id" | "name">[]}
          staff={(staff ?? []) as Pick<Profile, "id" | "full_name">[]}
          checklist={(checklist ?? []) as never}
          comments={(comments ?? []) as never}
          timeEntries={(timeEntries ?? []) as never}
          canManage={can(session.profile.role, "tasks.manage")}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Description</CardTitle></CardHeader>
            <CardContent><p className="whitespace-pre-wrap text-xs text-muted">{t.description || "No description."}</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-muted">Start</span><span>{formatDate(t.start_date)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Due</span><span>{formatDate(t.due_date)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Estimated</span><span>{t.estimated_hours != null ? `${t.estimated_hours}h` : "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Actual</span><span>{t.actual_hours != null ? `${Number(t.actual_hours).toFixed(1)}h` : "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Recurring</span><span>{t.recurrence ? titleCaseSafe(t.recurrence) : "No"}</span></div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Checklist</CardTitle></CardHeader>
            <CardContent><TaskChecklist taskId={t.id} checklist={(checklist ?? []) as never} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Time Log</CardTitle></CardHeader>
            <CardContent><TimeLog entries={(timeEntries ?? []) as never} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Comments</CardTitle></CardHeader>
            <CardContent><TaskComments taskId={t.id} comments={(comments ?? []) as never} /></CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function titleCaseSafe(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
