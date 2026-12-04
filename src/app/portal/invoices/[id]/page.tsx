import { notFound } from "next/navigation";
import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/ui/badge";
import { formatMoney, formatDate, titleCase } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PortalInvoiceDetail({ params }: { params: Promise<{ id: string }> }) {
  const { clientId } = await getPortalContext();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: invoice }, { data: items }, { data: payments }, { data: settings }, { data: client }] =
    await Promise.all([
      supabase.from("invoices").select("*").eq("id", id).eq("client_id", clientId).maybeSingle(),
      supabase.from("invoice_items").select("*").eq("invoice_id", id).order("position"),
      supabase.from("payments").select("amount, currency, method, paid_at, reference").eq("invoice_id", id).order("paid_at"),
      supabase.from("company_settings").select("company_name").eq("id", 1).single(),
      supabase.from("clients").select("company_name, billing_address").eq("id", clientId).maybeSingle(),
    ]);

  if (!invoice) notFound();

  const inv = invoice as unknown as {
    id: string; invoice_number: string; invoice_date: string; due_date: string | null;
    subtotal: number; discount_amount: number; tax_amount: number; total: number;
    amount_paid: number; currency: string; status: string; notes: string | null; terms: string | null;
  };

  const balance = Number(inv.total) - Number(inv.amount_paid);

  return (
    <div className="print:bg-white">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link href="/portal/invoices" className="text-xs text-muted hover:text-foreground">← All invoices</Link>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 shadow-sm print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="text-base font-bold">{(settings as unknown as { company_name: string })?.company_name ?? "Devlogicx"}</div>
            <div className="mt-1 text-[11px] text-muted">{(client as unknown as { company_name: string })?.company_name}</div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold">INVOICE</div>
            <div className="text-xs text-primary">{inv.invoice_number}</div>
            <div className="mt-1 text-[11px] text-muted">Issued {formatDate(inv.invoice_date)}</div>
            <div className="text-[11px] text-muted">Due {inv.due_date ? formatDate(inv.due_date) : "—"}</div>
            <div className="mt-1"><StatusBadge status={inv.status} /></div>
          </div>
        </div>

        <table className="mt-4 w-full text-xs">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 text-right font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Unit Price</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {((items ?? []) as unknown as Array<{ id: string; description: string; quantity: number; unit_price: number; line_total: number }>).map((it) => (
              <tr key={it.id} className="border-b border-border">
                <td className="py-2">{it.description}</td>
                <td className="py-2 text-right">{it.quantity}</td>
                <td className="py-2 text-right">{formatMoney(Number(it.unit_price), inv.currency)}</td>
                <td className="py-2 text-right">{formatMoney(Number(it.line_total), inv.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end">
          <div className="w-full max-w-56 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted">Subtotal</span><span>{formatMoney(Number(inv.subtotal), inv.currency)}</span></div>
            {Number(inv.discount_amount) > 0 && (
              <div className="flex justify-between"><span className="text-muted">Discount</span><span>-{formatMoney(Number(inv.discount_amount), inv.currency)}</span></div>
            )}
            {Number(inv.tax_amount) > 0 && (
              <div className="flex justify-between"><span className="text-muted">Tax</span><span>{formatMoney(Number(inv.tax_amount), inv.currency)}</span></div>
            )}
            <div className="flex justify-between border-t border-border pt-1 text-sm font-semibold"><span>Total</span><span>{formatMoney(Number(inv.total), inv.currency)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Paid</span><span>-{formatMoney(Number(inv.amount_paid), inv.currency)}</span></div>
            <div className="flex justify-between font-semibold"><span>Balance Due</span><span>{formatMoney(balance, inv.currency)}</span></div>
          </div>
        </div>

        {(payments ?? []).length > 0 && (
          <div className="mt-6">
            <div className="mb-2 text-xs font-semibold">Payment History</div>
            <table className="w-full text-xs">
              <tbody>
                {((payments ?? []) as unknown as Array<{ amount: number; currency: string; method: string; paid_at: string; reference: string | null }>).map((pay, idx) => (
                  <tr key={idx} className="border-b border-border last:border-0">
                    <td className="py-1.5">{formatDate(pay.paid_at)}</td>
                    <td className="py-1.5">{titleCase(pay.method)}{pay.reference ? ` · ${pay.reference}` : ""}</td>
                    <td className="py-1.5 text-right">{formatMoney(Number(pay.amount), pay.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(inv.notes || inv.terms) && (
          <div className="mt-6 space-y-2 border-t border-border pt-4 text-[11px] text-muted">
            {inv.notes && <p><span className="font-semibold text-foreground">Notes:</span> {inv.notes}</p>}
            {inv.terms && <p><span className="font-semibold text-foreground">Terms:</span> {inv.terms}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
