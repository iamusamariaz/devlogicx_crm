import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { NewTicketDialog } from "@/components/tickets/tickets-ui";
import { TICKET_STATUSES } from "@/lib/types";
import { formatDateTime, titleCase, relName } from "@/lib/utils";
import Link from "next/link";

export const metadata = { title: "Support Tickets" };
export const dynamic = "force-dynamic";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await requirePermission("tickets.view");
  const { status } = await searchParams;
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("support_tickets")
    .select("*, clients(company_name), projects(name), assigned_profile:profiles!support_tickets_assigned_to_fkey(full_name)")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (status && (TICKET_STATUSES as readonly string[]).includes(status)) {
    query = query.eq("status", status);
  }
  const [{ data: tickets }, { data: clients }, { data: projects }, { data: members }] = await Promise.all([
    Promise.resolve(query),
    supabase.from("clients").select("id, company_name").order("company_name"),
    supabase.from("projects").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").neq("role", "client").order("full_name"),
  ]);

  const rows = (tickets ?? []) as unknown as Array<{
    id: string; ticket_number: string; subject: string; category: string | null;
    priority: string; status: string; created_at: string; updated_at: string;
    clients?: { company_name: string }[] | { company_name: string } | null;
    projects?: { name: string }[] | { name: string } | null;
    assigned_profile?: { full_name: string }[] | { full_name: string } | null;
  }>;

  const openCount = rows.filter((t) => !["resolved", "closed"].includes(t.status)).length;
  const urgent = rows.filter((t) => t.priority === "urgent" && !["resolved", "closed"].includes(t.status)).length;

  return (
    <div>
      <PageHeader
        title="Support Tickets"
        description="Track and resolve client support requests."
        actions={can(session.profile.role, "tickets.manage") ? (
          <NewTicketDialog
            clients={(clients ?? []).map((c) => ({ id: c.id, label: c.company_name }))}
            projects={(projects ?? []).map((p) => ({ id: p.id, label: p.name }))}
            members={(members ?? []).map((m) => ({ id: m.id, label: m.full_name }))}
          />
        ) : undefined}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Open Tickets</div>
          <div className="mt-1 text-base font-semibold">{openCount}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Urgent</div>
          <div className="mt-1 text-base font-semibold">{urgent}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Total</div>
          <div className="mt-1 text-base font-semibold">{rows.length}</div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href="/tickets"
          className={`rounded-full border px-3 py-1 text-xs ${!status ? "border-primary bg-primary text-white" : "border-border bg-surface text-muted hover:text-foreground"}`}
        >
          All
        </Link>
        {TICKET_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/tickets?status=${s}`}
            className={`rounded-full border px-3 py-1 text-xs ${status === s ? "border-primary bg-primary text-white" : "border-border bg-surface text-muted hover:text-foreground"}`}
          >
            {titleCase(s)}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No tickets" description="Support tickets will appear here." />
        </div>
      ) : (
        <Card>
          <CardContent className="pt-5">
            <Table>
              <THead>
                <TR><TH>Ticket</TH><TH>Subject</TH><TH>Client</TH><TH>Priority</TH><TH>Status</TH><TH>Assigned</TH><TH>Updated</TH></TR>
              </THead>
              <TBody>
                {rows.map((t) => (
                  <TR key={t.id}>
                    <TD><Link href={`/tickets/${t.id}`} className="text-xs font-medium text-primary hover:underline">{t.ticket_number}</Link></TD>
                    <TD><Link href={`/tickets/${t.id}`} className="text-xs hover:underline">{t.subject}</Link></TD>
                    <TD className="text-xs">{relName(t.clients, "company_name")}</TD>
                    <TD><StatusBadge status={t.priority} /></TD>
                    <TD><StatusBadge status={t.status} /></TD>
                    <TD className="text-xs">{relName(t.assigned_profile, "full_name") || "—"}</TD>
                    <TD className="text-xs">{formatDateTime(t.updated_at)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
