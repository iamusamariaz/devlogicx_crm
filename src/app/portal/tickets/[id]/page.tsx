import { notFound } from "next/navigation";
import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/avatar";
import { PortalReplyForm } from "@/components/portal/portal-tickets";
import { formatDateTime, relName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PortalTicketDetail({ params }: { params: Promise<{ id: string }> }) {
  const { clientId } = await getPortalContext();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: ticket }, { data: messages }] = await Promise.all([
    supabase.from("support_tickets").select("*").eq("id", id).eq("client_id", clientId).maybeSingle(),
    supabase.from("ticket_messages").select("*, author:profiles(full_name)").eq("ticket_id", id).eq("is_internal", false).order("created_at"),
  ]);

  if (!ticket) notFound();

  const t = ticket as unknown as { id: string; ticket_number: string; subject: string; status: string; priority: string; description: string | null; created_at: string };

  return (
    <div>
      <Link href="/portal/tickets" className="text-xs text-muted hover:text-foreground">← All support requests</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold"><span className="text-primary">{t.ticket_number}</span> — {t.subject}</h1>
        <StatusBadge status={t.status} />
        <StatusBadge status={t.priority} />
      </div>

      <div className="space-y-4">
        <Card>
          <CardContent className="pt-5 text-xs">
            <div className="mb-1 text-[11px] text-muted">Opened {formatDateTime(t.created_at)}</div>
            <p className="whitespace-pre-wrap">{t.description ?? "—"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Conversation</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {((messages ?? []) as unknown as Array<{ id: string; body: string; created_at: string; author?: { full_name: string }[] | { full_name: string } | null }>).length === 0 && (
              <p className="text-xs text-muted">No replies yet.</p>
            )}
            {((messages ?? []) as unknown as Array<{ id: string; body: string; created_at: string; author?: { full_name: string }[] | { full_name: string } | null }>).map((m) => (
              <div key={m.id} className="rounded-lg border border-border p-3">
                <div className="mb-1.5 flex items-center gap-2">
                  <Avatar name={relName(m.author, "full_name") || "Devlogicx"} size="sm" />
                  <span className="text-xs font-medium">{relName(m.author, "full_name") || "Devlogicx Team"}</span>
                  <span className="text-[11px] text-muted">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="text-xs whitespace-pre-wrap">{m.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Reply</CardTitle></CardHeader>
          <CardContent><PortalReplyForm ticketId={t.id} /></CardContent>
        </Card>
      </div>
    </div>
  );
}
