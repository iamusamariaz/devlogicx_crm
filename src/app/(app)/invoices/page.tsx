import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { INVOICE_STATUSES } from "@/lib/types";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Invoices" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const session = await requirePermission("invoices.view");
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, Number(sp.page ?? 1));

  let query = supabase
    .from("invoices")
    .select("id, invoice_number, invoice_date, due_date, total, amount_paid, currency, status, clients(name)", { count: "exact" })
    .order("invoice_date", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (sp.q) query = query.ilike("invoice_number", `%${sp.q}%`);
  if (sp.status) query = query.eq("status", sp.status);

  const { data: invoices, count } = await query;
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const today = new Date().toISOString().slice(0, 10);

  const totals = (invoices ?? []).reduce(
    (acc, i) => {
      const inv = i as unknown as { total: number; amount_paid: number; currency: string; status: string };
      if (inv.currency === "USD") {
        acc.billed += Number(inv.total);
        acc.paid += Number(inv.amount_paid);
        if (["sent", "partially_paid", "overdue"].includes(inv.status)) acc.outstanding += Number(inv.total) - Number(inv.amount_paid);
      }
      return acc;
    },
    { billed: 0, paid: 0, outstanding: 0 }
  );

  return (
    <div>
      <PageHeader
        title="Invoices"
        description={`${total} invoice${total === 1 ? "" : "s"} · Outstanding: ${formatMoney(totals.outstanding)}`}
        actions={can(session.profile.role, "invoices.manage") ? (
          <Link href="/invoices/new"><Button><Plus className="h-4 w-4" /> Create Invoice</Button></Link>
        ) : undefined}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap items-center gap-2">
          <Input name="q" placeholder="Search invoice #…" defaultValue={sp.q} className="w-52" />
          <Select name="status" defaultValue={sp.status ?? ""} className="w-40">
            <option value="">All statuses</option>
            {INVOICE_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Button type="submit" variant="secondary">Filter</Button>
          {(sp.q || sp.status) && <Link href="/invoices" className="text-xs text-muted hover:text-foreground">Clear</Link>}
        </form>
      </div>

      {(invoices ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No invoices found" description={sp.q || sp.status ? "Try adjusting your filters." : "Create your first invoice."} />
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-surface shadow-sm">
            <Table>
              <THead>
                <TR><TH>Invoice</TH><TH>Client</TH><TH>Date</TH><TH>Due</TH><TH>Total</TH><TH>Paid</TH><TH>Balance</TH><TH>Status</TH></TR>
              </THead>
              <TBody>
                {(invoices ?? []).map((i) => {
                  const inv = i as unknown as {
                    id: string; invoice_number: string; invoice_date: string; due_date: string | null;
                    total: number; amount_paid: number; currency: string; status: string; clients?: { name: string } | null;
                  };
                  const overdue = inv.status === "overdue" || (["sent", "partially_paid"].includes(inv.status) && inv.due_date && inv.due_date < today);
                  return (
                    <TR key={inv.id}>
                      <TD><Link href={`/invoices/${inv.id}`} className="font-medium text-primary hover:underline">{inv.invoice_number}</Link></TD>
                      <TD className="text-xs">{inv.clients?.name ?? "—"}</TD>
                      <TD className="text-xs">{formatDate(inv.invoice_date)}</TD>
                      <TD className={`text-xs ${overdue ? "font-medium text-danger" : ""}`}>{formatDate(inv.due_date)}</TD>
                      <TD className="text-xs font-medium">{formatMoney(Number(inv.total), inv.currency)}</TD>
                      <TD className="text-xs text-success">{formatMoney(Number(inv.amount_paid), inv.currency)}</TD>
                      <TD className="text-xs">{formatMoney(Number(inv.total) - Number(inv.amount_paid), inv.currency)}</TD>
                      <TD><StatusBadge status={inv.status} /></TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted">
              <span>Page {page} of {totalPages} · {total} invoices</span>
              <div className="flex gap-2">
                {page > 1 && <Link href={`/invoices?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page - 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Previous</Link>}
                {page < totalPages && <Link href={`/invoices?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page + 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Next</Link>}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
