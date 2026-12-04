"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createProposal, updateProposal } from "@/actions/proposals";
import type { Client, Lead } from "@/lib/types";
import { formatMoney } from "@/lib/utils";

export function ProposalForm({
  clients,
  leads,
  initial,
  proposalId,
  defaultLeadId,
}: {
  clients: Pick<Client, "id" | "name" | "company_name">[];
  leads: Pick<Lead, "id" | "contact_person" | "company_name">[];
  initial?: Partial<Record<string, string>> & { items?: { description: string; quantity: number; unit_price: number }[] };
  proposalId?: string;
  defaultLeadId?: string;
}) {
  const [items, setItems] = React.useState(
    initial?.items?.length ? initial.items : [{ description: "", quantity: 1, unit_price: 0 }]
  );
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();
  const total = items.reduce((acc, it) => acc + (it.quantity || 0) * (it.unit_price || 0), 0);

  function setItem(i: number, patch: Partial<{ description: string; quantity: number; unit_price: number }>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const payload = { ...fd, items };
    const result = proposalId ? await updateProposal(proposalId, payload as never) : await createProposal(payload as never);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    toast("success", proposalId ? "Proposal updated." : "Proposal created as draft.");
    router.push(proposalId ? `/proposals/${proposalId}` : `/proposals/${(result as { id?: string }).id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="title">Proposal Title *</Label>
          <Input id="title" name="title" required defaultValue={initial?.title ?? ""} placeholder="e.g. E-commerce Website Redesign" />
        </div>
        <div>
          <Label htmlFor="client_id">Existing Client</Label>
          <Select id="client_id" name="client_id" defaultValue={initial?.client_id ?? ""}>
            <option value="">— None —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company_name ? `${c.name} — ${c.company_name}` : c.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="lead_id">…or Lead</Label>
          <Select id="lead_id" name="lead_id" defaultValue={initial?.lead_id ?? defaultLeadId ?? ""}>
            <option value="">— None —</option>
            {leads.map((l) => <option key={l.id} value={l.id}>{l.contact_person}{l.company_name ? ` — ${l.company_name}` : ""}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="valid_until">Valid Until</Label>
          <Input id="valid_until" name="valid_until" type="date" defaultValue={initial?.valid_until ?? ""} />
        </div>
      </section>

      <section className="grid gap-4">
        <div>
          <Label htmlFor="services">Services</Label>
          <Input id="services" name="services" defaultValue={initial?.services ?? ""} placeholder="e.g. UI/UX Design, WordPress Development" />
        </div>
        <div>
          <Label htmlFor="scope_of_work">Scope of Work</Label>
          <Textarea id="scope_of_work" name="scope_of_work" rows={4} defaultValue={initial?.scope_of_work ?? ""} />
        </div>
        <div>
          <Label htmlFor="deliverables">Deliverables</Label>
          <Textarea id="deliverables" name="deliverables" rows={3} defaultValue={initial?.deliverables ?? ""} />
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <Label className="mb-0">Pricing Line Items *</Label>
          <Button type="button" size="sm" variant="outline" onClick={() => setItems((prev) => [...prev, { description: "", quantity: 1, unit_price: 0 }])}>
            <Plus className="h-3.5 w-3.5" /> Add Item
          </Button>
        </div>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex gap-2">
              <Input value={item.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Deliverable / phase…" className="flex-1" required={i === 0} />
              <Input type="number" min="0" step="any" value={item.quantity || ""} onChange={(e) => setItem(i, { quantity: Number(e.target.value) })} placeholder="Qty" className="w-20" aria-label="Quantity" />
              <Input type="number" min="0" step="any" value={item.unit_price || ""} onChange={(e) => setItem(i, { unit_price: Number(e.target.value) })} placeholder="Price" className="w-32" aria-label="Unit price" />
              <span className="flex w-24 items-center justify-end text-xs font-medium">{formatMoney((item.quantity || 0) * (item.unit_price || 0))}</span>
              {items.length > 1 && (
                <Button type="button" variant="ghost" size="icon" onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))} aria-label="Remove item">
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              )}
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-end text-sm font-semibold">Total: {formatMoney(total)}</div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="timeline_text">Timeline</Label>
          <Input id="timeline_text" name="timeline_text" defaultValue={initial?.timeline_text ?? ""} placeholder="e.g. 6–8 weeks" />
        </div>
        <div>
          <Label htmlFor="payment_terms">Payment Terms</Label>
          <Input id="payment_terms" name="payment_terms" defaultValue={initial?.payment_terms ?? ""} placeholder="e.g. 50% upfront, 50% on delivery" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="terms">Terms & Conditions</Label>
          <Textarea id="terms" name="terms" rows={3} defaultValue={initial?.terms ?? ""} />
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={loading}>{proposalId ? "Save changes" : "Create proposal"}</Button>
      </div>
    </form>
  );
}
