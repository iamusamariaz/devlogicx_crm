import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Avatar } from "@/components/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { InviteMemberDialog } from "@/components/team/invite-member-dialog";
import { EditMemberDialog, ToggleActiveButton } from "@/components/team/member-actions";
import { ROLE_LABELS } from "@/lib/rbac";
import { formatDate, titleCase, relName } from "@/lib/utils";

export const metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const session = await requirePermission("team.view");
  const supabase = await createSupabaseServerClient();

  const [{ data: profiles }, { data: departments }, { data: tasks }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, departments(name)")
      .neq("role", "client")
      .order("full_name"),
    supabase.from("departments").select("id, name").order("name"),
    supabase.from("tasks").select("id, assigned_to, status, due_date"),
  ]);

  const members = (profiles ?? []) as unknown as (import("@/lib/types").Profile & {
    departments?: { name: string }[] | { name: string } | null;
  })[];
  const today = new Date().toISOString().slice(0, 10);

  const workload = new Map<string, { completed: number; active: number; overdue: number }>();
  for (const t of tasks ?? []) {
    const task = t as { assigned_to: string | null; status: string; due_date: string | null };
    if (!task.assigned_to) continue;
    const w = workload.get(task.assigned_to) ?? { completed: 0, active: 0, overdue: 0 };
    if (task.status === "completed") w.completed += 1;
    else {
      w.active += 1;
      if (task.due_date && task.due_date < today) w.overdue += 1;
    }
    workload.set(task.assigned_to, w);
  }

  const activeCount = members.filter((m) => m.is_active).length;
  const onLeave = members.filter((m) => m.employment_status === "on_leave").length;
  const totalOverdue = [...workload.values()].reduce((a, w) => a + w.overdue, 0);

  return (
    <div>
      <PageHeader
        title="Team"
        description="Employee directory, roles and workload overview."
        actions={can(session.profile.role, "team.manage") ? (
          <InviteMemberDialog departments={(departments ?? []) as { id: string; name: string }[]} />
        ) : undefined}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Total Members</div>
          <div className="mt-1 text-base font-semibold">{members.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Active Accounts</div>
          <div className="mt-1 text-base font-semibold">{activeCount}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">On Leave</div>
          <div className="mt-1 text-base font-semibold">{onLeave}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Overdue Tasks (Team)</div>
          <div className="mt-1 text-base font-semibold">{totalOverdue}</div>
        </div>
      </div>

      {members.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No team members yet" description="Invite your first team member to get started." />
        </div>
      ) : (
        <Card>
          <CardContent className="pt-5">
            <Table>
              <THead>
                <TR>
                  <TH>Member</TH>
                  <TH>Role</TH>
                  <TH>Department</TH>
                  <TH>Status</TH>
                  <TH className="text-center">Completed</TH>
                  <TH className="text-center">Active</TH>
                  <TH className="text-center">Overdue</TH>
                  <TH>Joined</TH>
                  {can(session.profile.role, "team.manage") && <TH className="text-right"></TH>}
                </TR>
              </THead>
              <TBody>
                {members.map((m) => {
                  const dept = relName(m.departments, "name");
                  const w = workload.get(m.id) ?? { completed: 0, active: 0, overdue: 0 };
                  return (
                    <TR key={m.id} className={!m.is_active ? "opacity-50" : undefined}>
                      <TD>
                        <div className="flex items-center gap-2">
                          <Avatar name={m.full_name} src={m.avatar_url} />
                          <div>
                            <div className="text-xs font-medium">{m.full_name}{m.id === session.profile.id ? " (you)" : ""}</div>
                            <div className="text-[11px] text-muted">{m.email}</div>
                          </div>
                        </div>
                      </TD>
                      <TD className="text-xs">{ROLE_LABELS[m.role] ?? titleCase(m.role)}</TD>
                      <TD className="text-xs">{dept ?? "—"}</TD>
                      <TD>
                        <StatusBadge status={m.employment_status} />
                      </TD>
                      <TD className="text-center text-xs">{w.completed}</TD>
                      <TD className="text-center text-xs">{w.active}</TD>
                      <TD className="text-center text-xs">
                        {w.overdue > 0 ? <span className="font-semibold text-red-600 dark:text-red-400">{w.overdue}</span> : 0}
                      </TD>
                      <TD className="text-xs">{m.joined_at ? formatDate(m.joined_at) : "—"}</TD>
                      {can(session.profile.role, "team.manage") && (
                        <TD className="text-right">
                          <div className="flex justify-end gap-1">
                            <EditMemberDialog member={m} departments={(departments ?? []) as { id: string; name: string }[]} />
                            <ToggleActiveButton id={m.id} isActive={m.is_active} />
                          </div>
                        </TD>
                      )}
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
