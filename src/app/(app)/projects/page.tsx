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
import { ProjectKanban } from "@/components/projects/project-kanban";
import { PROJECT_STATUSES, type Project } from "@/lib/types";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Projects" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; view?: string; page?: string }>;
}) {
  const session = await requirePermission("projects.view");
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, Number(sp.page ?? 1));

  let query = supabase
    .from("projects")
    .select("*, clients(name), services(name), profiles!projects_project_manager_id_fkey(full_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (sp.q) query = query.ilike("name", `%${sp.q}%`);
  if (sp.status) query = query.eq("status", sp.status);

  const [{ data: projects, count }, { data: kanbanProjects }] = await Promise.all([
    query,
    sp.view === "kanban"
      ? supabase.from("projects").select("*, clients(name)").order("created_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] }),
  ]);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Projects"
        description={`${total} project${total === 1 ? "" : "s"}`}
        actions={can(session.profile.role, "projects.manage") ? (
          <Link href="/projects/new"><Button><Plus className="h-4 w-4" /> Create Project</Button></Link>
        ) : undefined}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap items-center gap-2">
          <Input name="q" placeholder="Search projects…" defaultValue={sp.q} className="w-56" />
          <Select name="status" defaultValue={sp.status ?? ""} className="w-44">
            <option value="">All statuses</option>
            {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <Button type="submit" variant="secondary">Filter</Button>
          {(sp.q || sp.status) && <Link href="/projects" className="text-xs text-muted hover:text-foreground">Clear</Link>}
        </form>
        <div className="ml-auto flex rounded-lg border border-border p-0.5">
          <Link href="/projects" className={`rounded-md px-3 py-1.5 text-xs font-medium ${sp.view !== "kanban" ? "bg-primary text-white" : "text-muted"}`}>Table</Link>
          <Link href="/projects?view=kanban" className={`rounded-md px-3 py-1.5 text-xs font-medium ${sp.view === "kanban" ? "bg-primary text-white" : "text-muted"}`}>Kanban</Link>
        </div>
      </div>

      {sp.view === "kanban" ? (
        <ProjectKanban projects={(kanbanProjects ?? []) as unknown as Project[]} canManage={can(session.profile.role, "projects.view")} />
      ) : (projects ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            title="No projects found"
            description={sp.q || sp.status ? "Try adjusting your filters." : "Create your first project to start tracking delivery."}
            action={can(session.profile.role, "projects.manage") ? <Link href="/projects/new"><Button><Plus className="h-4 w-4" /> Create Project</Button></Link> : undefined}
          />
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-surface shadow-sm">
            <Table>
              <THead>
                <TR><TH>Project</TH><TH>Client</TH><TH>Service</TH><TH>Manager</TH><TH>Value</TH><TH>Progress</TH><TH>Status</TH><TH>Deadline</TH></TR>
              </THead>
              <TBody>
                {(projects ?? []).map((p) => {
                  const pr = p as unknown as Project & { profiles?: { full_name: string } | null };
                  return (
                    <TR key={pr.id}>
                      <TD><Link href={`/projects/${pr.id}`} className="font-medium hover:text-primary">{pr.name}</Link></TD>
                      <TD className="text-xs">{pr.clients?.name ?? "—"}</TD>
                      <TD className="text-xs">{pr.services?.name ?? "—"}</TD>
                      <TD className="text-xs">{pr.profiles?.full_name ?? "—"}</TD>
                      <TD className="text-xs font-medium">{formatMoney(Number(pr.final_price), pr.currency)}</TD>
                      <TD>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${pr.progress}%` }} />
                          </div>
                          <span className="text-[11px] text-muted">{pr.progress}%</span>
                        </div>
                      </TD>
                      <TD><StatusBadge status={pr.status} /></TD>
                      <TD className="text-xs">{formatDate(pr.deadline)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted">
              <span>Page {page} of {totalPages} · {total} projects</span>
              <div className="flex gap-2">
                {page > 1 && <Link href={`/projects?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page - 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Previous</Link>}
                {page < totalPages && <Link href={`/projects?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page + 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Next</Link>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
