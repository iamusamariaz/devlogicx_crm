import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/empty-state";
import { formatMoney, formatDate, titleCase } from "@/lib/utils";

export const metadata = { title: "Portal Dashboard" };
export const dynamic = "force-dynamic";

export default async function PortalDashboard() {
  const { clientId } = await getPortalContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: projects }, { data: invoices }, { data: payments }, { data: tickets }, { data: milestones }] =
    await Promise.all([
      supabase.from("projects").select("id, name, status, progress, deadline").eq("client_id", clientId).order("created_at", { ascending: false }).limit(10),
      supabase.from("invoices").select("id, invoice_number, total, amount_paid, currency, status, due_date, exchange_rate").eq("client_id", clientId).neq("status", "draft").order("invoice_date", { ascending: false }).limit(10),
      supabase.from("payments").select("amount, currency, exchange_rate, paid_at, method").eq("client_id", clientId).order("paid_at", { ascending: false }).limit(5),
      supabase.from("support_tickets").select("id, ticket_number, subject, status, created_at").eq("client_id", clientId).order("created_at", { ascending: false }).limit(5),
      supabase.from("project_milestones").select("id, title, due_date, is_completed, projects!inner(client_id)").eq("projects.client_id", clientId).eq("is_completed", false).order("due_date").limit(5),
    ]);

  const outstanding = (invoices ?? [])
    .filter((i) => ["sent", "partially_paid", "overdue"].includes((i as { status: string }).status))
    .reduce((a, i) => {
      const inv = i as { total: number; amount_paid: number; exchange_rate: number };
      return a + (Number(inv.total) - Number(inv.amount_paid)) * Number(inv.exchange_rate ?? 1);
    }, 0);

  const paidTotal = (invoices ?? [])
    .filter((i) => (i as { status: string }).status === "paid")
    .reduce((a, i) => {
      const inv = i as { total: number; exchange_rate: number };
      return a + Number(inv.total) * Number(inv.exchange_rate ?? 1);
    }, 0);

  const activeProjects = (projects ?? []).filter((p) => !["completed", "cancelled"].includes((p as { status: string }).status)).length;
  const openTickets = (tickets ?? []).filter((t) => !["resolved", "closed"].includes((t as { status: string }).status)).length;

  return (
    <div>
      <PageHeader title="Welcome back" description="An overview of your projects, invoices and support requests." />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Active Projects", value: String(activeProjects) },
          { label: "Outstanding Balance", value: formatMoney(outstanding) },
          { label: "Lifetime Paid", value: formatMoney(paidTotal) },
          { label: "Open Tickets", value: String(openTickets) },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <div className="text-[11px] text-muted">{k.label}</div>
            <div className="mt-1 text-lg font-semibold">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Your Projects</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(projects ?? []).length === 0 ? (
              <p className="text-xs text-muted">No projects yet.</p>
            ) : (projects ?? []).map((p) => {
              const proj = p as { id: string; name: string; status: string; progress: number; deadline: string | null };
              return (
                <Link key={proj.id} href={`/portal/projects/${proj.id}`} className="block rounded-lg border border-border p-3 hover:bg-slate-50 dark:hover:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">{proj.name}</span>
                    <StatusBadge status={proj.status} />
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${proj.progress ?? 0}%` }} />
                  </div>
                  <div className="mt-1 text-[11px] text-muted">
                    {proj.progress ?? 0}% complete{proj.deadline ? ` · due ${formatDate(proj.deadline)}` : ""}
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Recent Invoices</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(invoices ?? []).length === 0 ? <p className="text-xs text-muted">No invoices yet.</p> : (invoices ?? []).map((i) => {
              const inv = i as { id: string; invoice_number: string; total: number; currency: string; status: string; due_date: string };
              return (
                <Link key={inv.id} href={`/portal/invoices/${inv.id}`} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-900">
                  <span className="font-medium text-primary">{inv.invoice_number}</span>
                  <span>{formatMoney(Number(inv.total), inv.currency)}</span>
                  <StatusBadge status={inv.status} />
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Upcoming Milestones</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(milestones ?? []).length === 0 ? <p className="text-xs text-muted">No upcoming milestones.</p> : (milestones ?? []).map((m) => {
              const ms = m as { id: string; title: string; due_date: string | null };
              return (
                <div key={ms.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs">
                  <span className="font-medium">{ms.title}</span>
                  <span className="text-muted">{ms.due_date ? formatDate(ms.due_date) : "—"}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-sm">
              Support Requests
              <Link href="/portal/tickets" className="text-[11px] font-medium text-primary hover:underline">View all</Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(tickets ?? []).length === 0 ? <p className="text-xs text-muted">No support requests.</p> : (tickets ?? []).map((t) => {
              const tk = t as { id: string; ticket_number: string; subject: string; status: string };
              return (
                <Link key={tk.id} href={`/portal/tickets/${tk.id}`} className="flex items-center justify-between rounded-lg border border-border p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-900">
                  <span><span className="font-medium text-primary">{tk.ticket_number}</span> · {tk.subject}</span>
                  <StatusBadge status={tk.status} />
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-sm">Recent Payments</CardTitle></CardHeader>
          <CardContent>
            {(payments ?? []).length === 0 ? <p className="text-xs text-muted">No payments recorded yet.</p> : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-muted">
                    <th className="py-2 font-medium">Date</th>
                    <th className="py-2 font-medium">Method</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(payments ?? []).map((p, idx) => {
                    const pay = p as { amount: number; currency: string; method: string; paid_at: string };
                    return (
                      <tr key={idx} className="border-b border-border last:border-0">
                        <td className="py-2">{formatDate(pay.paid_at)}</td>
                        <td className="py-2">{titleCase(pay.method)}</td>
                        <td className="py-2 text-right font-medium">{formatMoney(Number(pay.amount), pay.currency)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
