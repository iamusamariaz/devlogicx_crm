"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { LEAD_STATUSES, LEAD_SOURCES, PRIORITIES, type Service, type Profile } from "@/lib/types";
import { titleCase } from "@/lib/utils";
import { createLead, updateLead, type LeadInput } from "@/actions/leads";

export function LeadForm({
  services,
  salespeople,
  initial,
  leadId,
}: {
  services: Service[];
  salespeople: Pick<Profile, "id" | "full_name" | "role">[];
  initial?: Partial<LeadInput> & { id?: string };
  leadId?: string;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const input = fd as unknown as LeadInput;
    const result = leadId ? await updateLead(leadId, input) : await createLead(input);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    toast("success", leadId ? "Lead updated." : "Lead created.");
    router.push(leadId ? `/leads/${leadId}` : `/leads/${(result as { id?: string }).id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact_person">Contact Person *</Label>
          <Input id="contact_person" name="contact_person" required defaultValue={initial?.contact_person ?? ""} />
        </div>
        <div>
          <Label htmlFor="company_name">Company Name</Label>
          <Input id="company_name" name="company_name" defaultValue={initial?.company_name ?? ""} />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={initial?.email ?? ""} />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" defaultValue={initial?.phone ?? ""} />
        </div>
        <div>
          <Label htmlFor="whatsapp">WhatsApp Number</Label>
          <Input id="whatsapp" name="whatsapp" defaultValue={initial?.whatsapp ?? ""} />
        </div>
        <div>
          <Label htmlFor="website_url">Website URL</Label>
          <Input id="website_url" name="website_url" type="url" placeholder="https://" defaultValue={initial?.website_url ?? ""} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="country">Country</Label>
          <Input id="country" name="country" defaultValue={initial?.country ?? ""} />
        </div>
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" defaultValue={initial?.city ?? ""} />
        </div>
        <div>
          <Label htmlFor="industry">Industry</Label>
          <Input id="industry" name="industry" defaultValue={initial?.industry ?? ""} />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="service_id">Required Service</Label>
          <Select id="service_id" name="service_id" defaultValue={initial?.service_id ?? ""}>
            <option value="">— Select service —</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="source">Lead Source</Label>
          <Select id="source" name="source" defaultValue={initial?.source ?? "other"}>
            {LEAD_SOURCES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="assigned_to">Assigned Salesperson</Label>
          <Select id="assigned_to" name="assigned_to" defaultValue={initial?.assigned_to ?? ""}>
            <option value="">— Unassigned —</option>
            {salespeople.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-4">
        <div>
          <Label htmlFor="estimated_budget">Estimated Budget (USD)</Label>
          <Input id="estimated_budget" name="estimated_budget" type="number" min="0" step="any" defaultValue={initial?.estimated_budget ?? ""} />
        </div>
        <div>
          <Label htmlFor="expected_value">Expected Project Value (USD)</Label>
          <Input id="expected_value" name="expected_value" type="number" min="0" step="any" defaultValue={initial?.expected_value ?? ""} />
        </div>
        <div>
          <Label htmlFor="priority">Priority</Label>
          <Select id="priority" name="priority" defaultValue={initial?.priority ?? "medium"}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="status">Lead Status</Label>
          <Select id="status" name="status" defaultValue={initial?.status ?? "new"}>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="next_follow_up">Next Follow-up Date</Label>
          <Input id="next_follow_up" name="next_follow_up" type="date" defaultValue={initial?.next_follow_up ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" name="notes" rows={3} defaultValue={initial?.notes ?? ""} />
        </div>
      </section>

      <input type="hidden" name="force" value="" />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={loading}>{leadId ? "Save changes" : "Create lead"}</Button>
      </div>
    </form>
  );
}
