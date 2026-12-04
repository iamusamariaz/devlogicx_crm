import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/avatar";
import { ProjectDetailClient } from "@/components/projects/project-detail-client";
import type { Project, Client, Service, Profile } from "@/lib/types";
import { formatDate, formatMoney, relName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("projects.view");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: project }, { data: milestones }, { data: members }, { data: comments }, { data: clients }, { data: services }, { data: managers }, { data: staff }, { data: tasks }] = await Promise.all([
    supabase.from("projects").select("*, clients(name), services(name), profiles!projects_project_manager_id_fkey(full_name)").eq("id", id).maybeSingle(),
    supabase.from("project_milestones").select("*").eq("project_id", id).order("position"),
    supabase.from("project_members").select("user_id, role_on_project, profiles(full_name, avatar_url)").eq("project_id", id),
    supabase.from("project_comments").select("*, profiles(full_name)").eq("project_id", id).order("created_at", { ascending: true }),
    supabase.from("clients").select("id, name, company_name").eq("status", "active").order("name"),
    supabase.from("services").select("id, name, description, is_active").order("name"),
    supabase.from("profiles").select("id, full_name").in("role", ["super_admin", "admin", "project_manager"]).eq("is_active", true).order("full_name"),
    supabase.from("profiles").select("id, full_name").neq("role", "client").eq("is_active", true).order("full_name"),
    supabase.from("tasks").select("id, title, status, priority, due_date, profiles(full_name)").eq("project_id", id).order("created_at", { ascending: false }).limit(30),
  ]);

  if (!project) notFound();
  const doneCount = (milestones ?? []).filter((m) => (m as { completed_at: string | null }).completed_at).length;
  const p = project as unknown as Project & { description: string | null; notes: string | null; clients?: { name: string } | null; services?: { name: string } | null; profiles?: { full_name: string } | null };

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/projects" className="mb-4 inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
      </Link>

      <div className="mb-4">
        <h1 className="text-xl font-semibold tracking-tight">{p.name}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
          <Link href={`/clients/${p.client_id}`} className="font-medium hover:text-primary">{p.clients?.name ?? "—"}</Link>
          <StatusBadge status={p.status} />
          <StatusBadge status={p.priority} />
          {p.services?.name && <span>{p.services.name}</span>}
          <span>Manager: {p.profiles?.full_name ?? "Unassigned"}</span>
        </div>
      </div>

      <ProjectDetailClient
        project={p}
        clients={(clients ?? []) as Pick<Client, "id" | "name" | "company_name">[]}
        services={(services ?? []) as Service[]}
        managers={(managers ?? []) as Pick<Profile, "id" | "full_name">[]}
        members={(members ?? []) as never}
        milestones={(milestones ?? []) as never}
        comments={(comments ?? []) as never}
        staff={(staff ?? []) as Pick<Profile, "id" | "full_name">[]}
        canManage={can(session.profile.role, "projects.manage")}
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Budget & Timeline</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between"><span className="text-muted">Start Date</span><span className="font-medium">{formatDate(p.start_date)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Deadline</span><span className="font-medium">{formatDate(p.deadline)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Completed</span><span className="font-medium">{formatDate(p.completed_at)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Estimated Budget</span><span className="font-medium">{formatMoney(p.estimated_budget == null ? null : Number(p.estimated_budget), p.currency)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Final Price</span><span className="font-medium">{formatMoney(Number(p.final_price), p.currency)}</span></div>
              <div>
                <div className="mb-1 flex justify-between"><span className="text-muted">Progress</span><span className="font-medium">{p.progress}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${p.progress}%` }} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Description</CardTitle></CardHeader>
            <CardContent><p className="whitespace-pre-wrap text-xs text-muted">{p.description || "No description."}</p></CardContent>
          </Card>

          {p.notes && (
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent><p className="whitespace-pre-wrap text-xs text-muted">{p.notes}</p></CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Milestones ({doneCount}/{(milestones ?? []).length})</CardTitle></CardHeader>
            <CardContent>
              {(milestones ?? []).length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">No milestones yet.</p>
              ) : (
                <ul className="space-y-2">
                  {(milestones ?? []).map((m) => {
                    const ms = m as { id: string; title: string; due_date: string | null; completed_at: string | null };
                    return (
                      <li key={ms.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                        <div className="flex items-center gap-2.5">
                          <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${ms.completed_at ? "border-success bg-success text-white" : "border-border"}`}>
                            {ms.completed_at && "✓"}
                          </span>
                          <div>
                            <div className={`text-xs font-medium ${ms.completed_at ? "line-through text-muted" : ""}`}>{ms.title}</div>
                            {ms.due_date && <div className="text-[10px] text-muted">Due {formatDate(ms.due_date)}</div>}
                          </div>
                        </div>
                        <span className="text-[10px] text-muted">{ms.completed_at ? formatDate(ms.completed_at) : ""}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Team</CardTitle></CardHeader>
            <CardContent>
              {(members ?? []).length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">No team members assigned.</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {(members ?? []).map((m) => {
                    const mem = m as unknown as { user_id: string; role_on_project: string | null; profiles?: { full_name: string; avatar_url: string | null } | null };
                    return (
                      <li key={mem.user_id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Avatar name={relName(mem.profiles, "full_name") || "?"} size="sm" />
                          <div>
                            <div className="text-xs font-medium">{relName(mem.profiles, "full_name") || "Member"}</div>
                            {mem.role_on_project && <div className="text-[10px] text-muted">{mem.role_on_project}</div>}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Project Tasks</CardTitle></CardHeader>
            <CardContent>
              {(tasks ?? []).length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">No tasks yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {(tasks ?? []).map((t) => {
                    const task = t as unknown as { id: string; title: string; status: string; priority: string; due_date: string | null; profiles?: { full_name: string } | null };
                    return (
                      <li key={task.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                        <Link href={`/tasks/${task.id}`} className="text-xs font-medium hover:text-primary">{task.title}</Link>
                        <div className="flex items-center gap-1.5">
                          {task.profiles && <span className="text-[10px] text-muted">{relName(task.profiles, "full_name")}</span>}
                          <StatusBadge status={task.priority} />
                          <StatusBadge status={task.status} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Discussion</CardTitle></CardHeader>
            <CardContent>
              <ul className="mb-4 space-y-3">
                {(comments ?? []).map((c) => {
                  const cm = c as { id: string; body: string; created_at: string; profiles?: { full_name: string } | null };
                  return (
                    <li key={cm.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                      <div className="flex items-center justify-between text-[10px] text-muted">
                        <span className="font-medium text-foreground">{relName(cm.profiles, "full_name") || "Unknown"}</span>
                        <span>{formatDate(cm.created_at)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-xs">{cm.body}</p>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
