import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/avatar";
import { DeleteTicketButton, TicketControls, TicketReplyForm } from "@/components/tickets/tickets-ui";
import { formatDateTime, relName, titleCase } from "@/lib/utils";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePermission("tickets.view");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: ticket }, { data: messages }, { data: members }] = await Promise.all([
    supabase
      .from("support_tickets")
      .select("*, clients(company_name), projects(name), assigned_profile:profiles!support_tickets_assigned_to_fkey(full_name), creator:profiles!support_tickets_created_by_fkey(full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("ticket_messages")
      .select("*, author:profiles(full_name)")
      .eq("ticket_id", id)
      .order("created_at"),
    supabase.from("profiles").select("id, full_name").neq("role", "client").order("full_name"),
  ]);

  if (!ticket) notFound();

  const t = ticket as unknown as {
    id: string; ticket_number: string; subject: string; description: string | null;
    category: string | null; priority: string; status: string; assigned_to: string | null;
    first_response_at: string | null; created_at: string; updated_at: string;
    clients?: { company_name: string }[] | { company_name: string } | null;
    projects?: { name: string }[] | { name: string } | null;
    assigned_profile?: { full_name: string }[] | { full_name: string } | null;
    creator?: { full_name: string }[] | { full_name: string } | null;
  };

  const visibleMessages = (messages ?? []).filter((m) => {
    const msg = m as { is_internal: boolean };
    return session.profile.role !== "client" || !msg.is_internal;
  });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/tickets" className="text-xs text-muted hover:text-foreground">← Back to tickets</Link>
          <h1 className="mt-1 text-lg font-semibold">
            <span className="text-primary">{t.ticket_number}</span> — {t.subject}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusBadge status={t.status} />
            <StatusBadge status={t.priority} />
            {t.category && <span className="text-[11px] text-muted">{titleCase(t.category)}</span>}
            <span className="text-[11px] text-muted">Created {formatDateTime(t.created_at)}</span>
          </div>
        </div>
        {can(session.profile.role, "tickets.manage") && <DeleteTicketButton id={t.id} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle className="text-sm">Description</CardTitle></CardHeader>
            <CardContent className="text-xs whitespace-pre-wrap">{t.description ?? "No description provided."}</CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Conversation ({visibleMessages.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {visibleMessages.length === 0 && <p className="text-xs text-muted">No messages yet.</p>}
              {visibleMessages.map((m) => {
                const msg = m as unknown as {
                  id: string; body: string; is_internal: boolean; created_at: string;
                  author?: { full_name: string }[] | { full_name: string } | null;
                };
                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-3 ${msg.is_internal ? "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40" : "border-border"}`}
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <Avatar name={relName(msg.author, "full_name") || "User"} size="sm" />
                      <span className="text-xs font-medium">{relName(msg.author, "full_name") || "Unknown"}</span>
                      {msg.is_internal && <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-200">Internal</span>}
                      <span className="text-[11px] text-muted">{formatDateTime(msg.created_at)}</span>
                    </div>
                    <p className="text-xs whitespace-pre-wrap">{msg.body}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Reply</CardTitle></CardHeader>
            <CardContent>
              <TicketReplyForm ticketId={t.id} canNote={can(session.profile.role, "tickets.manage")} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Details</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-muted">Client</span><span>{relName(t.clients, "company_name")}</span></div>
              <div className="flex justify-between"><span className="text-muted">Project</span><span>{relName(t.projects, "name") || "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Created by</span><span>{relName(t.creator, "full_name") || "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">First response</span><span>{t.first_response_at ? formatDateTime(t.first_response_at) : "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Last update</span><span>{formatDateTime(t.updated_at)}</span></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Manage</CardTitle></CardHeader>
            <CardContent>
              <TicketControls
                ticketId={t.id}
                status={t.status}
                priority={t.priority}
                assignedTo={t.assigned_to}
                members={(members ?? []).map((m) => ({ id: m.id, label: m.full_name }))}
                canManage={can(session.profile.role, "tickets.manage")}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
