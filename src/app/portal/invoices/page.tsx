import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { formatMoney, formatDate } from "@/lib/utils";

export const metadata = { title: "Portal Invoices" };
export const dynamic = "force-dynamic";

export default async function PortalInvoicesPage() {
  const { clientId } = await getPortalContext();
  const supabase = await createSupabaseServerClient();
  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, invoice_number, invoice_date, due_date, total, amount_paid, currency, status")
    .eq("client_id", clientId)
    .neq("status", "draft")
    .order("invoice_date", { ascending: false });

  const rows = (invoices ?? []) as unknown as Array<{
    id: string; invoice_number: string; invoice_date: string; due_date: string | null;
    total: number; amount_paid: number; currency: string; status: string;
  }>;

  const outstanding = rows
    .filter((i) => ["sent", "partially_paid", "overdue"].includes(i.status))
    .reduce((a, i) => a + (Number(i.total) - Number(i.amount_paid)), 0);

  return (
    <div>
      <PageHeader title="Invoices" description={`Outstanding balance: ${formatMoney(outstanding)}`} />
      {rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No invoices" description="Invoices will appear here when issued." />
        </div>
      ) : (
        <Card>
          <CardContent className="pt-5">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted">
                  <th className="py-2 font-medium">Invoice</th>
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 font-medium">Due</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Total</th>
                  <th className="py-2 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="border-b border-border last:border-0">
                    <td className="py-2"><Link href={`/portal/invoices/${i.id}`} className="font-medium text-primary hover:underline">{i.invoice_number}</Link></td>
                    <td className="py-2">{formatDate(i.invoice_date)}</td>
                    <td className="py-2">{i.due_date ? formatDate(i.due_date) : "—"}</td>
                    <td className="py-2"><StatusBadge status={i.status} /></td>
                    <td className="py-2 text-right">{formatMoney(Number(i.total), i.currency)}</td>
                    <td className="py-2 text-right font-medium">{formatMoney(Number(i.total) - Number(i.amount_paid), i.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
