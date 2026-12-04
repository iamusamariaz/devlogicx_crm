import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { toCSV } from "@/lib/utils";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session || !can(session.profile.role, "reports.view")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "leads";
  const from = url.searchParams.get("from") || "1970-01-01";
  const to = url.searchParams.get("to") || "2999-12-31";

  const supabase = await createSupabaseServerClient();
  let rows: Record<string, unknown>[] = [];

  if (type === "leads") {
    const { data } = await supabase
      .from("leads")
      .select("contact_person, company_name, email, country, industry, services(name), source, estimated_budget, expected_value, status, created_at")
      .gte("created_at", from)
      .lte("created_at", `${to}T23:59:59`);
    rows = (data ?? []).map((l) => {
      const lead = l as unknown as {
        contact_person: string; company_name: string; email: string; country: string | null; industry: string | null;
        services?: { name: string }[] | { name: string } | null; source: string; estimated_budget: number | null;
        expected_value: number | null; status: string; created_at: string;
      };
      const svc = lead.services ? (Array.isArray(lead.services) ? lead.services[0]?.name : lead.services.name) : "";
      return {
        contact: lead.contact_person, company: lead.company_name, email: lead.email, country: lead.country,
        industry: lead.industry, service: svc, source: lead.source, estimated_budget: lead.estimated_budget,
        expected_value: lead.expected_value, status: lead.status, created_at: lead.created_at,
      };
    });
  } else if (type === "revenue") {
    const { data } = await supabase
      .from("payments")
      .select("amount, currency, method, paid_at, invoices(invoice_number), clients(company_name)")
      .gte("paid_at", from)
      .lte("paid_at", to);
    rows = (data ?? []).map((p) => {
      const pay = p as unknown as {
        amount: number; currency: string; method: string; paid_at: string;
        invoices?: { invoice_number: string }[] | { invoice_number: string } | null;
        clients?: { company_name: string }[] | { company_name: string } | null;
      };
      const inv = pay.invoices ? (Array.isArray(pay.invoices) ? pay.invoices[0]?.invoice_number : pay.invoices.invoice_number) : "";
      const client = pay.clients ? (Array.isArray(pay.clients) ? pay.clients[0]?.company_name : pay.clients.company_name) : "";
      return { invoice: inv ?? "", client: client ?? "", amount: pay.amount, currency: pay.currency, method: pay.method, paid_at: pay.paid_at };
    });
  } else if (type === "expenses") {
    const { data } = await supabase
      .from("expenses")
      .select("title, amount, currency, expense_date, vendor, method, expense_categories(name), projects(name)")
      .gte("expense_date", from)
      .lte("expense_date", to);
    rows = (data ?? []).map((e) => {
      const exp = e as unknown as {
        title: string; amount: number; currency: string; expense_date: string; vendor: string | null; method: string;
        expense_categories?: { name: string }[] | { name: string } | null;
        projects?: { name: string }[] | { name: string } | null;
      };
      const cat = exp.expense_categories ? (Array.isArray(exp.expense_categories) ? exp.expense_categories[0]?.name : exp.expense_categories.name) : "";
      const proj = exp.projects ? (Array.isArray(exp.projects) ? exp.projects[0]?.name : exp.projects.name) : "";
      return { title: exp.title, category: cat, project: proj, vendor: exp.vendor, method: exp.method, amount: exp.amount, currency: exp.currency, date: exp.expense_date };
    });
  } else if (type === "projects") {
    const { data } = await supabase
      .from("projects")
      .select("name, status, priority, start_date, deadline, completed_at, final_price, services(name), clients(company_name)")
      .gte("start_date", from)
      .lte("start_date", to);
    rows = (data ?? []).map((p) => {
      const proj = p as unknown as {
        name: string; status: string; priority: string; start_date: string | null; deadline: string | null;
        completed_at: string | null; final_price: number | null;
        services?: { name: string }[] | { name: string } | null;
        clients?: { company_name: string }[] | { company_name: string } | null;
      };
      const svc = proj.services ? (Array.isArray(proj.services) ? proj.services[0]?.name : proj.services.name) : "";
      const client = proj.clients ? (Array.isArray(proj.clients) ? proj.clients[0]?.company_name : proj.clients.company_name) : "";
      return {
        name: proj.name, client, service: svc, status: proj.status, priority: proj.priority,
        start_date: proj.start_date, deadline: proj.deadline, completed_at: proj.completed_at, final_price: proj.final_price,
      };
    });
  } else {
    return NextResponse.json({ error: "Unknown report type" }, { status: 400 });
  }

  const csv = rows.length > 0 ? toCSV(rows) : "no data";
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-report-${from}-to-${to}.csv"`,
    },
  });
}
