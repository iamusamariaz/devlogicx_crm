import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { NewPortalTicketForm } from "@/components/portal/portal-tickets";
import { formatDateTime } from "@/lib/utils";

export const metadata = { title: "Portal Support" };
export const dynamic = "force-dynamic";

export default async function PortalTicketsPage() {
  const { clientId } = await getPortalContext();
  const supabase = await createSupabaseServerClient();
  const { data: tickets } = await supabase
    .from("support_tickets")
    .select("id, ticket_number, subject, status, priority, created_at")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  const rows = (tickets ?? []) as unknown as Array<{
    id: string; ticket_number: string; subject: string; status: string; priority: string; created_at: string;
  }>;

  return (
    <div>
      <PageHeader title="Support" description="Open a support request or track existing ones." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="pt-5">
            {rows.length === 0 ? (
              <EmptyState title="No support requests" description="Submit a request using the form." />
            ) : (
              <div className="space-y-2">
                {rows.map((t) => (
                  <Link key={t.id} href={`/portal/tickets/${t.id}`} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-900">
                    <div>
                      <span className="font-medium text-primary">{t.ticket_number}</span> · {t.subject}
                      <div className="text-[11px] text-muted">{formatDateTime(t.created_at)}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <h3 className="mb-3 text-sm font-semibold">New Support Request</h3>
            <NewPortalTicketForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
