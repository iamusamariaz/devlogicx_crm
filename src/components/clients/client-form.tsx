"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createClient, updateClient, type ClientInput } from "@/actions/clients";
import { CLIENT_TYPES, type Profile } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function ClientForm({
  managers,
  initial,
  clientId,
}: {
  managers: Pick<Profile, "id" | "full_name">[];
  initial?: Partial<ClientInput>;
  clientId?: string;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const input = Object.fromEntries(new FormData(e.currentTarget).entries()) as unknown as ClientInput;
    const result = clientId ? await updateClient(clientId, input) : await createClient(input);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    toast("success", clientId ? "Client updated." : "Client created.");
    if (clientId) router.refresh();
    else router.push(`/clients/${(result as { id?: string }).id}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}

      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Client Name *</Label>
          <Input id="name" name="name" required defaultValue={initial?.name ?? ""} />
        </div>
        <div>
          <Label htmlFor="company_name">Company Name</Label>
          <Input id="company_name" name="company_name" defaultValue={initial?.company_name ?? ""} />
        </div>
        <div>
          <Label htmlFor="email">Email *</Label>
          <Input id="email" name="email" type="email" required defaultValue={initial?.email ?? ""} />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" defaultValue={initial?.phone ?? ""} />
        </div>
        <div>
          <Label htmlFor="whatsapp">WhatsApp</Label>
          <Input id="whatsapp" name="whatsapp" defaultValue={initial?.whatsapp ?? ""} />
        </div>
        <div>
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" type="url" placeholder="https://" defaultValue={initial?.website ?? ""} />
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
          <Label htmlFor="client_type">Client Type</Label>
          <Select id="client_type" name="client_type" defaultValue={initial?.client_type ?? "business"}>
            {CLIENT_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue={initial?.status ?? "active"}>
            {["active", "inactive", "archived"].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="account_manager_id">Account Manager</Label>
          <Select id="account_manager_id" name="account_manager_id" defaultValue={initial?.account_manager_id ?? ""}>
            <option value="">— Unassigned —</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </Select>
        </div>
      </section>

      <section className="grid gap-4">
        <div>
          <Label htmlFor="billing_address">Billing Address</Label>
          <Textarea id="billing_address" name="billing_address" rows={2} defaultValue={initial?.billing_address ?? ""} />
        </div>
        <div>
          <Label htmlFor="registration_details">Company Registration Details</Label>
          <Input id="registration_details" name="registration_details" defaultValue={initial?.registration_details ?? ""} />
        </div>
        <div>
          <Label htmlFor="notes">Internal Notes</Label>
          <Textarea id="notes" name="notes" rows={3} defaultValue={initial?.notes ?? ""} />
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={loading}>{clientId ? "Save changes" : "Create client"}</Button>
      </div>
    </form>
  );
}
