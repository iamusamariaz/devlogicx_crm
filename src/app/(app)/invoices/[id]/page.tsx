import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { InvoiceDetailActions } from "@/components/invoices/invoice-detail-client";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("invoices.view");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: invoice }, { data: settings }, { data: payments }] = await Promise.all([
    supabase.from("invoices").select("*, clients(name, company_name, email, billing_address, country), projects(name)").eq("id", id).maybeSingle(),
    supabase.from("company_settings").select("*").eq("id", 1).single(),
    supabase.from("payments").select("*").eq("invoice_id", id).order("paid_at", { ascending: false }),
  ]);
  if (!invoice) notFound();

  const inv = invoice as unknown as {
    id: string; invoice_number: string; invoice_date: string; due_date: string | null; currency: string;
    discount: number; tax_rate: number; subtotal: number; total: number; amount_paid: number; status: string;
    notes: string | null; terms: string | null;
    clients: { name: string; company_name: string | null; email: string; billing_address: string | null; country: string | null }[] | { name: string; company_name: string | null; email: string; billing_address: string | null; country: string | null } | null;
    projects: { name: string }[] | { name: string } | null;
  };
  const settingsData = settings as unknown as { company_name: string; tax_label: string };
  const client = Array.isArray(inv.clients) ? inv.clients[0] : inv.clients;
  const project = Array.isArray(inv.projects) ? inv.projects[0] : inv.projects;
  const items = (await supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position")).data ?? [];
  const balance = Number(inv.total) - Number(inv.amount_paid);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/invoices" className="mb-4 inline-flex items-center gap-1 text-xs text-muted hover:text-foreground print:hidden">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to invoices
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{inv.invoice_number}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            <StatusBadge status={inv.status} />
            <span>Issued {formatDate(inv.invoice_date)}</span>
            {inv.due_date && <span>· Due {formatDate(inv.due_date)}</span>}
          </div>
        </div>
        <InvoiceDetailActions
          invoiceId={inv.id}
          status={inv.status}
          balance={balance}
          currency={inv.currency}
          canManage={can(session.profile.role, "invoices.manage")}
          canPayments={can(session.profile.role, "payments.manage")}
        />
      </div>

      <Card className="print:border-0 print:shadow-none">
        <CardContent className="pt-6">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-6">
            <div>
              <div className="text-sm font-semibold">{settingsData?.company_name ?? "Devlogicx"}</div>
              <div className="mt-1 text-xs text-muted">Invoice {inv.invoice_number}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Bill To</div>
              <div className="mt-1 text-sm font-medium">{client?.company_name || client?.name || "—"}</div>
              {client?.name && client?.company_name && <div className="text-xs text-muted">{client.name}</div>}
              {client?.email && <div className="text-xs text-muted">{client.email}</div>}
              {client?.billing_address && <div className="text-xs text-muted">{client.billing_address}</div>}
              {client?.country && <div className="text-xs text-muted">{client.country}</div>}
            </div>
          </div>

          <Table>
            <THead>
              <TR><TH>Description</TH><TH className="text-right">Qty</TH><TH className="text-right">Unit Price</TH><TH className="text-right">Amount</TH></TR>
            </THead>
            <TBody>
              {items.map((it) => {
                const item = it as { id: string; description: string; quantity: number; unit_price: number; total: number };
                return (
                  <TR key={item.id}>
                    <TD className="text-xs">{item.description}</TD>
                    <TD className="text-right text-xs">{item.quantity}</TD>
                    <TD className="text-right text-xs">{formatMoney(Number(item.unit_price), inv.currency)}</TD>
                    <TD className="text-right text-xs font-medium">{formatMoney(Number(item.total), inv.currency)}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>

          <div className="mt-6 flex justify-end">
            <dl className="w-64 space-y-1.5 text-xs">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatMoney(Number(inv.subtotal), inv.currency)}</dd></div>
              {Number(inv.discount) > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="text-danger">−{formatMoney(Number(inv.discount), inv.currency)}</dd></div>}
              {Number(inv.tax_rate) > 0 && <div className="flex justify-between"><dt className="text-muted">{settingsData?.tax_label ?? "Tax"} ({Number(inv.tax_rate)}%)</dt><dd>{formatMoney(Number(inv.total) - (Number(inv.subtotal) - Number(inv.discount)), inv.currency)}</dd></div>}
              <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold"><dt>Total</dt><dd>{formatMoney(Number(inv.total), inv.currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Paid</dt><dd className="text-success">{formatMoney(Number(inv.amount_paid), inv.currency)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Balance Due</dt><dd className={balance > 0 ? "text-danger" : "text-success"}>{formatMoney(balance, inv.currency)}</dd></div>
            </dl>
          </div>

          {project && <p className="mt-6 text-xs text-muted">Project: <Link href={`/projects/${(inv as unknown as { project_id: string }).project_id}`} className="hover:text-primary">{project.name}</Link></p>}
          {inv.notes && <div className="mt-4"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Notes</div><p className="mt-1 whitespace-pre-wrap text-xs text-muted">{inv.notes}</p></div>}
          {inv.terms && <div className="mt-3"><div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Terms</div><p className="mt-1 whitespace-pre-wrap text-xs text-muted">{inv.terms}</p></div>}
        </CardContent>
      </Card>

      <Card className="mt-4 print:hidden">
        <CardContent className="pt-5">
          <h3 className="mb-3 text-sm font-semibold">Payment History</h3>
          {(payments ?? []).length === 0 ? (
            <p className="py-4 text-center text-xs text-muted">No payments recorded.</p>
          ) : (
            <Table>
              <THead><TR><TH>Date</TH><TH>Method</TH><TH>Reference</TH><TH className="text-right">Amount</TH></TR></THead>
              <TBody>
                {(payments ?? []).map((p) => {
                  const pay = p as { id: string; paid_at: string; method: string; reference: string | null; amount: number; currency: string };
                  return (
                    <TR key={pay.id}>
                      <TD className="text-xs">{formatDate(pay.paid_at)}</TD>
                      <TD className="text-xs">{titleCase(pay.method)}</TD>
                      <TD className="text-xs text-muted">{pay.reference ?? "—"}</TD>
                      <TD className="text-right text-xs font-medium text-success">{formatMoney(Number(pay.amount), pay.currency)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
