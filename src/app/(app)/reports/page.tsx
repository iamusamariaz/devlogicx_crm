import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { RevenueChart, StatusPie, ServiceBar, TeamBar } from "@/components/charts";
import { formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; country?: string; service?: string; employee?: string }>;
}) {
  await requirePermission("reports.view");
  const sp = await searchParams;
  const today = new Date();
  const yearStart = new Date(today.getFullYear(), 0, 1).toISOString().slice(0, 10);
  const from = sp.from || yearStart;
  const to = sp.to || today.toISOString().slice(0, 10);
  const country = sp.country || "";
  const service = sp.service || "";
  const employee = sp.employee || "";

  const supabase = await createSupabaseServerClient();

  const [
    { data: leads }, { data: payments }, { data: expenses },
    { data: invoices }, { data: projects }, { data: tasks },
    { data: clients }, { data: services }, { data: members },
  ] = await Promise.all([
    supabase.from("leads").select("id, status, source, expected_value, country, service_id, assigned_to, created_at").gte("created_at", from).lte("created_at", `${to}T23:59:59`),
    supabase.from("payments").select("amount, exchange_rate, method, paid_at, client_id").gte("paid_at", from).lte("paid_at", to),
    supabase.from("expenses").select("amount, exchange_rate, expense_date").gte("expense_date", from).lte("expense_date", to),
    supabase.from("invoices").select("id, client_id, total, exchange_rate, amount_paid, status, currency").neq("status", "draft"),
    supabase.from("projects").select("id, name, status, final_price, service_id, completed_at, start_date").gte("start_date", from).lte("start_date", to),
    supabase.from("tasks").select("id, assigned_to, status, due_date"),
    supabase.from("clients").select("id, company_name, country"),
    supabase.from("services").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").neq("role", "client").order("full_name"),
  ]);

  const serviceNames = new Map((services ?? []).map((s) => [s.id, s.name]));
  const clientNames = new Map((clients ?? []).map((c) => [c.id, c.company_name]));
  const clientCountries = new Map((clients ?? []).map((c) => [c.id, c.country]));

  const filteredLeads = (leads ?? []).filter((l) => {
    const lead = l as { country: string | null; service_id: string | null; assigned_to: string | null };
    if (country && (lead.country ?? "") !== country) return false;
    if (service && lead.service_id !== service) return false;
    if (employee && lead.assigned_to !== employee) return false;
    return true;
  });

  const filteredPayments = (payments ?? []).filter((p) => {
    const pay = p as { client_id: string; exchange_rate: number };
    if (country && (clientCountries.get(pay.client_id) ?? "") !== country) return false;
    void pay.exchange_rate;
    return true;
  });

  const filteredExpenses = (expenses ?? []) as { amount: number; exchange_rate: number; expense_date: string }[];
  const filteredProjects = (projects ?? []).filter((p) => {
    const proj = p as { service_id: string | null; start_date: string | null };
    if (service && proj.service_id !== service) return false;
    return true;
  });

  const won = filteredLeads.filter((l) => (l as { status: string }).status === "won").length;
  const conversion = filteredLeads.length ? Math.round((won / filteredLeads.length) * 100) : 0;
  const revenue = filteredPayments.reduce((a, p) => a + Number((p as { amount: number }).amount) * Number((p as { exchange_rate: number }).exchange_rate ?? 1), 0);
  const expenseTotal = filteredExpenses.reduce((a, e) => a + Number(e.amount) * Number(e.exchange_rate ?? 1), 0);
  const outstanding = (invoices ?? [])
    .filter((i) => ["sent", "partially_paid", "overdue"].includes((i as { status: string }).status))
    .reduce((a, i) => {
      const inv = i as { total: number; amount_paid: number; exchange_rate: number; client_id: string };
      if (country && (clientCountries.get(inv.client_id) ?? "") !== country) return a;
      return a + (Number(inv.total) - Number(inv.amount_paid)) * Number(inv.exchange_rate ?? 1);
    }, 0);

  const revenueByMonth = new Map<string, number>();
  for (const p of filteredPayments) {
    const pay = p as { paid_at: string; amount: number; exchange_rate: number };
    const month = pay.paid_at.slice(0, 7);
    revenueByMonth.set(month, (revenueByMonth.get(month) ?? 0) + Number(pay.amount) * Number(pay.exchange_rate ?? 1));
  }
  const revenueSeries = [...revenueByMonth.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([month, total]) => ({ month, revenue: Math.round(total) }));

  const leadsBySource = new Map<string, number>();
  for (const l of filteredLeads) {
    const src = titleCase((l as { source: string }).source);
    leadsBySource.set(src, (leadsBySource.get(src) ?? 0) + 1);
  }
  const sourceSeries = [...leadsBySource.entries()].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);

  const revenueByService = new Map<string, number>();
  for (const p of filteredProjects) {
    const proj = p as { service_id: string | null; final_price: number };
    const name = proj.service_id ? serviceNames.get(proj.service_id) ?? "Other" : "Other";
    revenueByService.set(name, (revenueByService.get(name) ?? 0) + Number(proj.final_price));
  }
  const serviceSeries = [...revenueByService.entries()].map(([srv, total]) => ({ service: srv, total })).sort((a, b) => b.total - a.total).slice(0, 8);

  const projectStatus = new Map<string, number>();
  for (const p of filteredProjects) {
    const st = (p as { status: string }).status;
    projectStatus.set(st, (projectStatus.get(st) ?? 0) + 1);
  }
  const projectStatusSeries = [...projectStatus.entries()].map(([status, count]) => ({ status, count }));

  const todayStr = to;
  const teamWorkload = new Map<string, { completed: number; active: number; overdue: number }>();
  for (const t of tasks ?? []) {
    const task = t as { assigned_to: string | null; status: string; due_date: string | null };
    if (!task.assigned_to) continue;
    if (employee && task.assigned_to !== employee) continue;
    const w = teamWorkload.get(task.assigned_to) ?? { completed: 0, active: 0, overdue: 0 };
    if (task.status === "completed") w.completed += 1;
    else {
      w.active += 1;
      if (task.due_date && task.due_date < todayStr) w.overdue += 1;
    }
    teamWorkload.set(task.assigned_to, w);
  }
  const teamSeries = (members ?? [])
    .filter((m) => teamWorkload.has(m.id))
    .map((m) => ({ name: m.full_name, ...(teamWorkload.get(m.id) as { completed: number; active: number; overdue: number }) }));

  const revenueByClient = new Map<string, number>();
  for (const p of filteredPayments) {
    const pay = p as { client_id: string; amount: number; exchange_rate: number };
    const name = clientNames.get(pay.client_id) ?? "Unknown";
    revenueByClient.set(name, (revenueByClient.get(name) ?? 0) + Number(pay.amount) * Number(pay.exchange_rate ?? 1));
  }
  const topClients = [...revenueByClient.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);

  const countries = [...new Set((clients ?? []).map((c) => (c as { country: string | null }).country).filter(Boolean))] as string[];

  const qs = new URLSearchParams({ from, to, country, service, employee }).toString();

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description="Business performance across leads, revenue, projects and team."
        actions={
          <div className="flex gap-2">
            <a href={`/api/reports/export?type=leads&${qs}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">Export Leads</a>
            <a href={`/api/reports/export?type=revenue&${qs}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">Export Revenue</a>
            <a href={`/api/reports/export?type=expenses&${qs}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800">Export Expenses</a>
          </div>
        }
      />

      <form className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm" method="get">
        <div>
          <label className="mb-1 block text-[11px] text-muted">From</label>
          <input type="date" name="from" defaultValue={from} className="rounded-lg border border-border bg-transparent px-2 py-1.5 text-xs" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-muted">To</label>
          <input type="date" name="to" defaultValue={to} className="rounded-lg border border-border bg-transparent px-2 py-1.5 text-xs" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-muted">Country</label>
          <select name="country" defaultValue={country} className="rounded-lg border border-border bg-transparent px-2 py-1.5 text-xs">
            <option value="">All</option>
            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-muted">Service</label>
          <select name="service" defaultValue={service} className="rounded-lg border border-border bg-transparent px-2 py-1.5 text-xs">
            <option value="">All</option>
            {(services ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-muted">Employee</label>
          <select name="employee" defaultValue={employee} className="rounded-lg border border-border bg-transparent px-2 py-1.5 text-xs">
            <option value="">All</option>
            {(members ?? []).map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-white hover:bg-primary-hover">Apply Filters</button>
      </form>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          { label: "Leads", value: String(filteredLeads.length) },
          { label: "Won", value: String(won) },
          { label: "Conversion", value: `${conversion}%` },
          { label: "Revenue (USD)", value: formatMoney(revenue) },
          { label: "Expenses (USD)", value: formatMoney(expenseTotal) },
          { label: "Outstanding (USD)", value: formatMoney(outstanding) },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-border bg-surface p-3 shadow-sm">
            <div className="text-[11px] text-muted">{k.label}</div>
            <div className="mt-1 text-base font-semibold">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Revenue by Month (USD)</CardTitle></CardHeader>
          <CardContent><RevenueChart data={revenueSeries} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Revenue by Service (project value)</CardTitle></CardHeader>
          <CardContent><ServiceBar data={serviceSeries} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Leads by Source</CardTitle></CardHeader>
          <CardContent><StatusPie data={sourceSeries} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Project Status Distribution</CardTitle></CardHeader>
          <CardContent><StatusPie data={projectStatusSeries} /></CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader><CardTitle className="text-sm">Team Productivity</CardTitle></CardHeader>
        <CardContent>
          {teamSeries.length === 0 ? <EmptyState title="No task activity in range" /> : <TeamBar data={teamSeries} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm">Top Clients by Revenue (USD)</CardTitle></CardHeader>
        <CardContent>
          {topClients.length === 0 ? <p className="py-6 text-center text-xs text-muted">No payments recorded in range.</p> : (
            <table className="w-full text-xs">
              <tbody>
                {topClients.map(([name, total]) => (
                  <tr key={name} className="border-b border-border last:border-0">
                    <td className="py-2 font-medium">{name}</td>
                    <td className="py-2 text-right">{formatMoney(total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
