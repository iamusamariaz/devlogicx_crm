import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { AddExpenseDialog, DeleteExpenseButton } from "@/components/expenses/expense-form";
import type { CompanySettings } from "@/lib/types";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Expenses" };
export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const session = await requirePermission("expenses.view");
  const supabase = await createSupabaseServerClient();

  const [{ data: expenses }, { data: categories }, { data: projects }, { data: settings }] = await Promise.all([
    supabase.from("expenses").select("*, expense_categories(name), projects(name)").order("expense_date", { ascending: false }).limit(200),
    supabase.from("expense_categories").select("id, name").order("name"),
    supabase.from("projects").select("id, name").order("name"),
    supabase.from("company_settings").select("*").eq("id", 1).single(),
  ]);

  const rows = expenses ?? [];
  const totalUSD = rows.reduce((acc, e) => acc + Number((e as { amount: number }).amount) * Number((e as { exchange_rate: number }).exchange_rate ?? 1), 0);
  const thisMonth = rows.filter((e) => String((e as { expense_date: string }).expense_date).startsWith(new Date().toISOString().slice(0, 7)));
  const monthUSD = thisMonth.reduce((acc, e) => acc + Number((e as { amount: number }).amount) * Number((e as { exchange_rate: number }).exchange_rate ?? 1), 0);

  const byCategory = new Map<string, number>();
  for (const e of rows) {
    const exp = e as { amount: number; exchange_rate: number; expense_categories?: { name: string }[] | { name: string } | null };
    const name = (Array.isArray(exp.expense_categories) ? exp.expense_categories[0]?.name : exp.expense_categories?.name) ?? "Uncategorized";
    byCategory.set(name, (byCategory.get(name) ?? 0) + Number(exp.amount) * Number(exp.exchange_rate ?? 1));
  }

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Track agency spending by category and project."
        actions={can(session.profile.role, "expenses.manage") ? (
          <AddExpenseDialog
            categories={(categories ?? []) as { id: string; name: string }[]}
            projects={(projects ?? []) as { id: string; name: string }[]}
            defaultCurrency={(settings as unknown as CompanySettings)?.default_currency ?? "USD"}
          />
        ) : undefined}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Total Expenses (USD)</div>
          <div className="mt-1 text-base font-semibold">{formatMoney(totalUSD)}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">This Month (USD)</div>
          <div className="mt-1 text-base font-semibold">{formatMoney(monthUSD)}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Entries</div>
          <div className="mt-1 text-base font-semibold">{rows.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Top Category</div>
          <div className="mt-1 text-base font-semibold">
            {[...byCategory.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—"}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No expenses recorded" description="Record your first expense to track spending." />
        </div>
      ) : (
        <Card>
          <CardContent className="pt-5">
            <Table>
              <THead>
                <TR><TH>Expense</TH><TH>Category</TH><TH>Project</TH><TH>Vendor</TH><TH>Method</TH><TH>Date</TH><TH className="text-right">Amount</TH>{can(session.profile.role, "expenses.manage") && <TH className="print:hidden"></TH>}</TR>
              </THead>
              <TBody>
                {rows.map((e) => {
                  const exp = e as unknown as {
                    id: string; title: string; amount: number; currency: string; expense_date: string;
                    method: string; vendor: string | null;
                    expense_categories?: { name: string }[] | { name: string } | null;
                    projects?: { name: string }[] | { name: string } | null;
                  };
                  const cat = Array.isArray(exp.expense_categories) ? exp.expense_categories[0]?.name : exp.expense_categories?.name;
                  const proj = Array.isArray(exp.projects) ? exp.projects[0]?.name : exp.projects?.name;
                  return (
                    <TR key={exp.id}>
                      <TD className="text-xs font-medium">{exp.title}</TD>
                      <TD className="text-xs">{cat ?? "—"}</TD>
                      <TD className="text-xs">{proj ?? "—"}</TD>
                      <TD className="text-xs">{exp.vendor ?? "—"}</TD>
                      <TD className="text-xs">{titleCase(exp.method)}</TD>
                      <TD className="text-xs">{formatDate(exp.expense_date)}</TD>
                      <TD className="text-right text-xs font-medium">{formatMoney(Number(exp.amount), exp.currency)}</TD>
                      {can(session.profile.role, "expenses.manage") && <TD className="text-right print:hidden"><DeleteExpenseButton id={exp.id} /></TD>}
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
