"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Printer, Send, Ban, Wallet, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { setInvoiceStatus, deleteInvoice, recordPayment } from "@/actions/finance";
import { PAYMENT_METHODS } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function InvoiceDetailActions({
  invoiceId,
  status,
  balance,
  currency,
  canManage,
  canPayments,
}: {
  invoiceId: string;
  status: string;
  balance: number;
  currency: string;
  canManage: boolean;
  canPayments: boolean;
}) {
  const [payOpen, setPayOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onMarkSent() {
    setBusy(true);
    const res = await setInvoiceStatus(invoiceId, "sent");
    setBusy(false);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Invoice marked as sent."); router.refresh(); }
  }

  async function onCancel() {
    setBusy(true);
    const res = await setInvoiceStatus(invoiceId, "cancelled");
    setBusy(false);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Invoice cancelled."); router.refresh(); }
  }

  async function onPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const res = await recordPayment(invoiceId, fd as { amount: string; method: string; paid_at: string; reference?: string; notes?: string; exchange_rate?: string });
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Payment recorded.");
    setPayOpen(false);
    router.refresh();
  }

  async function onDelete() {
    setBusy(true);
    const res = await deleteInvoice(invoiceId);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    router.push("/invoices");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      {canPayments && balance > 0 && status !== "cancelled" && (
        <Button variant="success" onClick={() => setPayOpen(true)}><Wallet className="h-4 w-4" /> Record Payment</Button>
      )}
      {canManage && status === "draft" && (
        <Button onClick={onMarkSent} loading={busy}><Send className="h-4 w-4" /> Mark as Sent</Button>
      )}
      <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / PDF</Button>
      {canManage && status !== "cancelled" && status !== "paid" && (
        <Button variant="outline" onClick={onCancel} loading={busy}><Ban className="h-4 w-4" /> Cancel</Button>
      )}
      {canManage && <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}

      <Dialog open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment" description={`Balance due: ${balance.toFixed(2)} ${currency}`}>
        <form onSubmit={onPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pay-amount">Amount *</Label>
              <Input id="pay-amount" name="amount" type="number" min="0.01" step="any" max={balance} required defaultValue={balance.toFixed(2)} />
            </div>
            <div>
              <Label htmlFor="pay-method">Method</Label>
              <Select id="pay-method" name="method" defaultValue="bank_transfer">
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{titleCase(m)}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="paid-at">Date</Label>
              <Input id="paid-at" name="paid_at" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required />
            </div>
            <div>
              <Label htmlFor="pay-ref">Reference</Label>
              <Input id="pay-ref" name="reference" placeholder="Transaction ID" />
            </div>
          </div>
          <div>
            <Label htmlFor="pay-notes">Notes</Label>
            <Textarea id="pay-notes" name="notes" rows={2} />
          </div>
          <div className="flex justify-end"><Button type="submit" variant="success" loading={busy}>Record Payment</Button></div>
        </form>
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Invoice" description="This action cannot be undone.">
        <p className="mb-4 text-sm text-muted">Delete this draft invoice?</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onDelete}>Delete</Button>
        </div>
      </Dialog>
    </div>
  );
}
