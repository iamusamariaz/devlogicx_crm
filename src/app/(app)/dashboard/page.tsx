import Link from "next/link";
import {
  DollarSign, Users, Target, FolderKanban, CheckSquare, AlertTriangle,
  Wallet, TrendingUp,
} from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { getDashboardData, computeRange, type RangeKey } from "@/lib/dashboard";
import { formatMoney, formatDate, titleCase, relName } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/kpi-card";
import { RevenueChart, FunnelChart, StatusPie, ServiceBar, TeamBar } from "@/components/charts";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "this_year", label: "This Year" },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const session = await requireStaff();
  const params = await searchParams;
  const range = computeRange(params.range, params.from, params.to);
  const data = await getDashboardData(range);
  const k = data.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Welcome back, {session.profile.full_name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted">Agency overview · {range.label}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={`/dashboard?range=${r.key}`}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                params.range === r.key || (!params.range && r.key === "this_month")
                  ? "bg-primary text-white"
                  : "border border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {r.label}
            </Link>
          ))}
          <form className="flex items-center gap-1.5">
            <input type="hidden" name="range" value="custom" />
            <input type="date" name="from" defaultValue={params.from} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs" />
            <input type="date" name="to" defaultValue={params.to} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs" />
            <button className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium hover:bg-slate-50 cursor-pointer">Apply</button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Total Revenue" value={formatMoney(k.totalRevenue)} icon={<DollarSign className="h-4 w-4" />} tone="success" />
        <KpiCard label={`Revenue (${range.label})`} value={formatMoney(k.monthlyRevenue)} icon={<TrendingUp className="h-4 w-4" />} />
        <KpiCard label="Outstanding" value={formatMoney(k.outstanding)} icon={<Wallet className="h-4 w-4" />} tone={k.outstanding > 0 ? "warning" : "default"} />
        <KpiCard label="Clients" value={`${k.activeClients}/${k.totalClients}`} icon={<Users className="h-4 w-4" />} />
        <KpiCard label={`Leads (${range.label})`} value={k.newLeads} icon={<Target className="h-4 w-4" />} />
        <KpiCard label="Conversion Rate" value={`${k.conversionRate}%`} icon={<TrendingUp className="h-4 w-4" />} tone={k.conversionRate >= 20 ? "success" : "default"} />
        <KpiCard label="Active Projects" value={k.activeProjects} icon={<FolderKanban className="h-4 w-4" />} />
        <KpiCard label="Completed Projects" value={k.completedProjects} icon={<FolderKanban className="h-4 w-4" />} tone="success" />
        <KpiCard label="Pending Tasks" value={k.pendingTasks} icon={<CheckSquare className="h-4 w-4" />} />
        <KpiCard label="Overdue Tasks" value={k.overdueTasks} icon={<AlertTriangle className="h-4 w-4" />} tone={k.overdueTasks > 0 ? "danger" : "default"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Revenue Overview (This Year)</CardTitle></CardHeader>
          <CardContent><RevenueChart data={data.revenueByMonth} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Lead Conversion Funnel</CardTitle></CardHeader>
          <CardContent><FunnelChart data={data.funnel} /></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Project Status Distribution</CardTitle></CardHeader>
          <CardContent><StatusPie data={data.projectStatus} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Revenue by Service</CardTitle></CardHeader>
          <CardContent><ServiceBar data={data.revenueByService} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Team Performance</CardTitle></CardHeader>
          <CardContent><TeamBar data={data.teamPerformance} /></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Overdue Invoices</CardTitle>
            <Link href="/invoices?status=overdue" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {data.overdueInvoices.length === 0 ? (
              <EmptyState title="No overdue invoices" description="Every invoice is on schedule." />
            ) : (
              <Table>
                <THead><TR><TH>Invoice</TH><TH>Client</TH><TH>Due</TH><TH className="text-right">Balance</TH></TR></THead>
                <TBody>
                  {data.overdueInvoices.map((inv) => (
                    <TR key={inv.id}>
                      <TD><Link href={`/invoices/${inv.id}`} className="font-medium text-primary hover:underline">{inv.invoice_number}</Link></TD>
                      <TD className="text-xs">{relName(inv.clients) || "—"}</TD>
                      <TD className="text-xs text-danger">{formatDate(inv.due_date)}</TD>
                      <TD className="text-right text-xs font-medium">{formatMoney(Number(inv.total) - Number(inv.amount_paid), inv.currency)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent Leads</CardTitle>
            <Link href="/leads" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent>
            {data.recentLeads.length === 0 ? (
              <EmptyState title="No leads yet" description="New leads will appear here." />
            ) : (
              <Table>
                <THead><TR><TH>Contact</TH><TH>Source</TH><TH>Status</TH></TR></THead>
                <TBody>
                  {data.recentLeads.map((lead) => (
                    <TR key={lead.id}>
                      <TD>
                        <Link href={`/leads/${lead.id}`} className="text-xs font-medium hover:text-primary">
                          {lead.contact_person}
                          {lead.company_name && <span className="text-muted"> · {lead.company_name}</span>}
                        </Link>
                      </TD>
                      <TD className="text-xs">{titleCase(lead.source)}</TD>
                      <TD><StatusBadge status={lead.status} /></TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent Payments</CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentPayments.length === 0 ? (
              <EmptyState title="No payments recorded yet" />
            ) : (
              <Table>
                <THead><TR><TH>Client</TH><TH>Method</TH><TH>Date</TH><TH className="text-right">Amount</TH></TR></THead>
                <TBody>
                  {data.recentPayments.map((p) => (
                    <TR key={p.id}>
                      <TD className="text-xs">{relName(p.clients) || "—"}</TD>
                      <TD className="text-xs">{titleCase(p.method)}</TD>
                      <TD className="text-xs">{formatDate(p.paid_at)}</TD>
                      <TD className="text-right text-xs font-medium text-success">{formatMoney(Number(p.amount), p.currency)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Upcoming Deadlines</CardTitle>
          </CardHeader>
          <CardContent>
            {data.upcomingDeadlines.length === 0 ? (
              <EmptyState title="No upcoming deadlines" />
            ) : (
              <ul className="space-y-2.5">
                {data.upcomingDeadlines.map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                    <Link href={`/projects/${p.id}`} className="text-xs font-medium hover:text-primary">{p.name}</Link>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={p.status} />
                      <span className="text-[11px] text-muted">{formatDate(p.deadline)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
