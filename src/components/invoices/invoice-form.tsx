"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createInvoice, updateInvoice, type LineItemInput } from "@/actions/finance";
import type { Client, CompanySettings, Project } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

export function InvoiceForm({
  clients,
  projects,
  settings,
  initial,
  invoiceId,
}: {
  clients: Pick<Client, "id" | "name" | "company_name">[];
  projects: Pick<Project, "id" | "name" | "client_id">[];
  settings: CompanySettings;
  initial?: {
    client_id?: string; project_id?: string; invoice_date?: string; due_date?: string;
    currency?: string; discount?: string; tax_rate?: string; notes?: string; terms?: string;
    items?: LineItemInput[];
  };
  invoiceId?: string;
}) {
  const [items, setItems] = React.useState<LineItemInput[]>(
    initial?.items?.length ? initial.items : [{ description: "", quantity: 1, unit_price: 0 }]
  );
  const [clientId, setClientId] = React.useState(initial?.client_id ?? "");
  const [discount, setDiscount] = React.useState(initial?.discount ?? "0");
  const [taxRate, setTaxRate] = React.useState(initial?.tax_rate ?? String(settings.tax_rate));
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  const subtotal = items.reduce((acc, it) => acc + (it.quantity || 0) * (it.unit_price || 0), 0);
  const afterDiscount = Math.max(0, subtotal - (Number(discount) || 0));
  const total = afterDiscount * (1 + (Number(taxRate) || 0) / 100);

  const clientProjects = projects.filter((p) => !clientId || p.client_id === clientId);

  function setItem(i: number, patch: Partial<LineItemInput>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const payload = { ...fd, items };
    const result = invoiceId ? await updateInvoice(invoiceId, payload as never) : await createInvoice(payload as never);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    toast("success", invoiceId ? "Invoice updated." : "Invoice created as draft.");
    if (invoiceId) { router.refresh(); }
    else { router.push(`/invoices/${(result as { id?: string }).id}`); }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="client_id">Client *</Label>
          <Select id="client_id" name="client_id" required value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">— Select client —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company_name ? `${c.name} — ${c.company_name}` : c.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="project_id">Project</Label>
          <Select id="project_id" name="project_id" defaultValue={initial?.project_id ?? ""}>
            <option value="">— None —</option>
            {clientProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="invoice_date">Invoice Date</Label>
          <Input id="invoice_date" name="invoice_date" type="date" defaultValue={initial?.invoice_date ?? new Date().toISOString().slice(0, 10)} />
        </div>
        <div>
          <Label htmlFor="due_date">Due Date</Label>
          <Input id="due_date" name="due_date" type="date" defaultValue={initial?.due_date ?? ""} />
        </div>
        <div>
          <Label htmlFor="currency">Currency</Label>
          <Select id="currency" name="currency" defaultValue={initial?.currency ?? settings.default_currency}>
            {settings.supported_currencies.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <Label className="mb-0">Line Items *</Label>
          <Button type="button" size="sm" variant="outline" onClick={() => setItems((prev) => [...prev, { description: "", quantity: 1, unit_price: 0 }])}>
            <Plus className="h-3.5 w-3.5" /> Add Item
          </Button>
        </div>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={item.description}
                onChange={(e) => setItem(i, { description: e.target.value })}
                placeholder="Description of work…"
                className="flex-1"
                required={i === 0}
              />
              <Input
                type="number" min="0" step="any" value={item.quantity || ""}
                onChange={(e) => setItem(i, { quantity: Number(e.target.value) })}
                placeholder="Qty" className="w-20" aria-label="Quantity"
              />
              <Input
                type="number" min="0" step="any" value={item.unit_price || ""}
                onChange={(e) => setItem(i, { unit_price: Number(e.target.value) })}
                placeholder="Unit price" className="w-32" aria-label="Unit price"
              />
              <span className="flex w-28 items-center justify-end text-xs font-medium">
                {formatMoney((item.quantity || 0) * (item.unit_price || 0))}
              </span>
              {items.length > 1 && (
                <Button type="button" variant="ghost" size="icon" onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove item">
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-4">
          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" name="notes" rows={2} defaultValue={initial?.notes ?? ""} />
          </div>
          <div>
            <Label htmlFor="terms">Terms</Label>
            <Textarea id="terms" name="terms" rows={2} defaultValue={initial?.terms ?? "Payment due within 14 days."} />
          </div>
        </div>
        <div className="rounded-xl border border-border bg-slate-50 p-4 dark:bg-slate-900/60">
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="discount">Discount ({settings.default_currency})</Label>
              <Input id="discount" name="discount" type="number" min="0" step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="tax_rate">{settings.tax_label} Rate (%)</Label>
              <Input id="tax_rate" name="tax_rate" type="number" min="0" step="any" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            </div>
          </div>
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-medium">{formatMoney(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="font-medium text-danger">−{formatMoney(Number(discount) || 0)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">{settings.tax_label} ({Number(taxRate) || 0}%)</dt><dd className="font-medium">{formatMoney(total - afterDiscount)}</dd></div>
            <div className="flex justify-between border-t border-border pt-2 text-sm"><dt className="font-semibold">Total</dt><dd className="font-semibold">{formatMoney(total)}</dd></div>
          </dl>
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={loading}>{invoiceId ? "Save changes" : "Create draft invoice"}</Button>
      </div>
    </form>
  );
}
