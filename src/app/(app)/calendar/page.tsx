import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { CalendarBoard, type CalendarEventRow, type RefOption } from "@/components/calendar/calendar-board";
import { relName } from "@/lib/utils";

export const metadata = { title: "Calendar" };
export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const session = await requirePermission("calendar.view");
  const supabase = await createSupabaseServerClient();

  const [{ data: events }, { data: clients }, { data: projects }, { data: leads }, { data: members }] =
    await Promise.all([
      supabase
        .from("calendar_events")
        .select("*, clients(company_name), projects(name), leads(company_name), assigned_profile:profiles!calendar_events_assigned_to_fkey(full_name)")
        .gte("start_at", new Date(Date.now() - 90 * 86400000).toISOString())
        .lte("start_at", new Date(Date.now() + 180 * 86400000).toISOString())
        .order("start_at"),
      supabase.from("clients").select("id, company_name").order("company_name"),
      supabase.from("projects").select("id, name").order("name"),
      supabase.from("leads").select("id, company_name").order("company_name"),
      supabase.from("profiles").select("id, full_name").neq("role", "client").order("full_name"),
    ]);

  const rows: CalendarEventRow[] = (events ?? []).map((raw) => {
    const e = raw as unknown as {
      id: string; title: string; type: string; description: string | null;
      start_at: string; end_at: string | null; all_day: boolean;
      assigned_to: string | null; client_id: string | null; project_id: string | null; lead_id: string | null;
      clients?: { company_name: string }[] | { company_name: string } | null;
      projects?: { name: string }[] | { name: string } | null;
      leads?: { company_name: string }[] | { company_name: string } | null;
      assigned_profile?: { full_name: string }[] | { full_name: string } | null;
    };
    return {
      id: e.id,
      title: e.title,
      type: e.type,
      description: e.description,
      start_at: e.start_at,
      end_at: e.end_at,
      all_day: e.all_day,
      assigned_to: e.assigned_to,
      client_id: e.client_id,
      project_id: e.project_id,
      lead_id: e.lead_id,
      client_name: relName(e.clients, "company_name"),
      project_name: relName(e.projects, "name"),
      lead_company: relName(e.leads, "company_name"),
      assigned_name: relName(e.assigned_profile, "full_name"),
    };
  });

  const toOptions = (data: { id: string }[] | null, labelFn: (row: never) => string): RefOption[] =>
    ((data ?? []) as never[]).map((row) => ({ id: (row as { id: string }).id, label: labelFn(row) }));

  return (
    <div>
      <PageHeader
        title="Calendar"
        description="Follow-ups, meetings, deadlines and reminders in one place."
      />
      <CalendarBoard
        events={rows}
        clients={toOptions(clients, (c: { company_name: string }) => c.company_name)}
        projects={toOptions(projects, (p: { name: string }) => p.name)}
        leads={toOptions(leads, (l: { company_name: string }) => l.company_name)}
        members={toOptions(members, (m: { full_name: string }) => m.full_name)}
        canManage={can(session.profile.role, "calendar.manage")}
      />
    </div>
  );
}
