import { createSupabaseServerClient } from "@/lib/supabase/server";
import { relName } from "@/lib/utils";

export type RangeKey = "today" | "7d" | "30d" | "this_month" | "last_month" | "this_year" | "custom";

export function computeRange(range: string | undefined, from?: string, to?: string): { start: string; end: string; label: string } {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  const iso = (d: Date) => d.toISOString();
  switch (range) {
    case "today": return { start: iso(new Date(now.getFullYear(), now.getMonth(), now.getDate())), end: iso(end), label: "Today" };
    case "7d": { const s = new Date(end); s.setDate(s.getDate() - 6); s.setHours(0, 0, 0, 0); return { start: iso(s), end: iso(end), label: "Last 7 Days" }; }
    case "30d": { const s = new Date(end); s.setDate(s.getDate() - 29); s.setHours(0, 0, 0, 0); return { start: iso(s), end: iso(end), label: "Last 30 Days" }; }
    case "last_month": { const s = new Date(now.getFullYear(), now.getMonth() - 1, 1); const e = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59); return { start: iso(s), end: iso(e), label: "Last Month" }; }
    case "this_year": return { start: iso(new Date(now.getFullYear(), 0, 1)), end: iso(end), label: "This Year" };
    case "custom": {
      if (from && to) return { start: iso(new Date(from + "T00:00:00")), end: iso(new Date(to + "T23:59:59")), label: "Custom" };
      return { start: iso(new Date(now.getFullYear(), now.getMonth(), 1)), end: iso(end), label: "This Month" };
    }
    default: return { start: iso(new Date(now.getFullYear(), now.getMonth(), 1)), end: iso(end), label: "This Month" };
  }
}

export interface Kpis {
  totalRevenue: number;
  monthlyRevenue: number;
  outstanding: number;
  totalClients: number;
  activeClients: number;
  totalLeads: number;
  newLeads: number;
  conversionRate: number;
  activeProjects: number;
  completedProjects: number;
  pendingTasks: number;
  overdueTasks: number;
}

export async function getDashboardData(range: { start: string; end: string }) {
  const supabase = await createSupabaseServerClient();
  const start = range.start;
  const end = range.end;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const today = new Date().toISOString().slice(0, 10);

  const [
    paymentsAll, paymentsRange, invoicesOpen, clients, leadsAll, leadsRange,
    projectsActive, projectsCompleted, tasksPending, tasksOverdue, revenueByMonth,
    funnel, projectStatus, revenueByService, teamPerf, recentLeads, recentPayments,
    overdueInvoices, upcoming, activities,
  ] = await Promise.all([
    supabase.from("payments").select("amount, exchange_rate, paid_at"),
    supabase.from("payments").select("amount, exchange_rate").gte("paid_at", start.slice(0, 10)).lte("paid_at", end.slice(0, 10)),
    supabase.from("invoices").select("total, amount_paid, currency").in("status", ["sent", "partially_paid", "overdue"]),
    supabase.from("clients").select("id, status"),
    supabase.from("leads").select("id, status, created_at"),
    supabase.from("leads").select("id").gte("created_at", start).lte("created_at", end),
    supabase.from("projects").select("id", { count: "exact", head: true }).in("status", ["planning", "in_progress", "client_review", "revision", "on_hold", "not_started"]),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).in("status", ["todo", "in_progress", "in_review"]),
    supabase.from("tasks").select("id", { count: "exact", head: true }).in("status", ["todo", "in_progress", "in_review", "blocked"]).lt("due_date", today),
    supabase.from("payments").select("amount, exchange_rate, paid_at").gte("paid_at", new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10)),
    supabase.from("leads").select("status", { count: "exact", head: false }).then(({ data }) => data ?? []),
    supabase.from("projects").select("status", { count: "exact", head: false }).then(({ data }) => data ?? []),
    supabase.from("invoices").select("total, currency, projects(services(name))").in("status", ["sent", "partially_paid", "paid", "overdue"]).then(({ data }) => data ?? []),
    supabase.from("tasks").select("assigned_to, status, profiles(full_name)").not("assigned_to", "is", null).then(({ data }) => data ?? []),
    supabase.from("leads").select("id, contact_person, company_name, status, created_at, source").order("created_at", { ascending: false }).limit(6),
    supabase.from("payments").select("id, amount, currency, method, paid_at, clients(name)").order("paid_at", { ascending: false }).limit(6),
    supabase.from("invoices").select("id, invoice_number, total, amount_paid, currency, due_date, clients(name)").in("status", ["sent", "partially_paid", "overdue"]).lt("due_date", today).order("due_date").limit(6),
    supabase.from("projects").select("id, name, deadline, status").not("deadline", "is", null).in("status", ["planning", "in_progress", "client_review", "revision", "not_started"]).gte("deadline", today).order("deadline").limit(6),
    supabase.from("activity_logs").select("id, action, entity_type, entity_id, created_at, profiles(full_name)").order("created_at", { ascending: false }).limit(8),
  ]);

  const sumPayments = (rows: { amount: number; exchange_rate: number }[] | null) =>
    (rows ?? []).reduce((acc, p) => acc + Number(p.amount) * Number(p.exchange_rate ?? 1), 0);

  const wonLeads = (leadsAll.data ?? []).filter((l) => l.status === "won").length;
  const totalLeads = (leadsAll.data ?? []).length;

  const monthMap = new Map<string, number>();
  for (let i = 0; i < 12; i++) {
    const d = new Date();
    d.setMonth(d.getMonth() - (11 - i));
    monthMap.set(d.toISOString().slice(0, 7), 0);
  }
  for (const p of revenueByMonth.data ?? []) {
    const key = String(p.paid_at).slice(0, 7);
    if (monthMap.has(key)) monthMap.set(key, (monthMap.get(key) ?? 0) + Number(p.amount) * Number(p.exchange_rate ?? 1));
  }

  const funnelMap = new Map<string, number>();
  for (const l of funnel) funnelMap.set(l.status, (funnelMap.get(l.status) ?? 0) + 1);

  const projStatusMap = new Map<string, number>();
  for (const p of projectStatus) projStatusMap.set(p.status, (projStatusMap.get(p.status) ?? 0) + 1);

  const svcMap = new Map<string, number>();
  for (const inv of revenueByService) {
    const name = relName((inv.projects as unknown as { services?: unknown } | null)?.services, "name") || "Other";
    const rate = inv.currency === "USD" ? 1 : Number(inv.total) > 0 ? 1 : 1;
    svcMap.set(name, (svcMap.get(name) ?? 0) + Number(inv.total) * rate);
  }

  const teamMap = new Map<string, { completed: number; active: number; overdue: number }>();
  for (const t of teamPerf) {
    const name = relName(t.profiles, "full_name") || "Unassigned";
    const cur = teamMap.get(name) ?? { completed: 0, active: 0, overdue: 0 };
    if (t.status === "completed") cur.completed++;
    else if (t.status === "blocked") cur.overdue++;
    else cur.active++;
    teamMap.set(name, cur);
  }

  const kpis: Kpis = {
    totalRevenue: sumPayments(paymentsAll.data),
    monthlyRevenue: sumPayments(paymentsRange.data),
    outstanding: (invoicesOpen.data ?? []).reduce((acc, i) => acc + (Number(i.total) - Number(i.amount_paid)), 0),
    totalClients: (clients.data ?? []).length,
    activeClients: (clients.data ?? []).filter((c) => c.status === "active").length,
    totalLeads,
    newLeads: (leadsRange.data ?? []).length,
    conversionRate: totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0,
    activeProjects: projectsActive.count ?? 0,
    completedProjects: projectsCompleted.count ?? 0,
    pendingTasks: tasksPending.count ?? 0,
    overdueTasks: tasksOverdue.count ?? 0,
  };

  return {
    kpis,
    revenueByMonth: Array.from(monthMap.entries()).map(([month, revenue]) => ({
      month: new Date(month + "-01").toLocaleDateString("en-US", { month: "short" }),
      revenue: Math.round(revenue),
    })),
    funnel: Array.from(funnelMap.entries()).map(([status, count]) => ({ status, count })),
    projectStatus: Array.from(projStatusMap.entries()).map(([status, count]) => ({ status, count })),
    revenueByService: Array.from(svcMap.entries())
      .map(([service, total]) => ({ service, total: Math.round(total) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8),
    teamPerformance: Array.from(teamMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.completed - a.completed)
      .slice(0, 6),
    recentLeads: recentLeads.data ?? [],
    recentPayments: recentPayments.data ?? [],
    overdueInvoices: overdueInvoices.data ?? [],
    upcomingDeadlines: upcoming.data ?? [],
    recentActivities: activities.data ?? [],
    monthStart,
  };
}
