"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { changePassword, updateProfile } from "@/actions/auth";
import { updateCompanySettings, createService, toggleService, createDepartment, toggleAutomationRule } from "@/actions/settings";

export function ProfileForm({
  fullName,
  phone,
  jobTitle,
}: {
  fullName: string;
  phone: string | null;
  jobTitle: string | null;
}) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const result = await updateProfile(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Saved.");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="pf-name">Full Name *</Label>
          <Input id="pf-name" name="full_name" required defaultValue={fullName} />
        </div>
        <div>
          <Label htmlFor="pf-title">Job Title</Label>
          <Input id="pf-title" name="job_title" defaultValue={jobTitle ?? ""} />
        </div>
        <div>
          <Label htmlFor="pf-phone">Phone</Label>
          <Input id="pf-phone" name="phone" defaultValue={phone ?? ""} />
        </div>
      </div>
      <Button type="submit" disabled={loading}>{loading ? "Saving..." : "Save Profile"}</Button>
    </form>
  );
}

export function PasswordForm() {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const result = await changePassword(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Password updated.");
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="pw-current">Current Password *</Label>
          <Input id="pw-current" name="current" type="password" required />
        </div>
        <div>
          <Label htmlFor="pw-new">New Password * (min 8 chars)</Label>
          <Input id="pw-new" name="password" type="password" required minLength={8} />
        </div>
      </div>
      <Button type="submit" disabled={loading}>{loading ? "Updating..." : "Change Password"}</Button>
    </form>
  );
}

export function CompanyForm({
  settings,
}: {
  settings: {
    company_name: string; primary_color: string; default_currency: string;
    supported_currencies: string[]; tax_rate: number; tax_label: string;
    invoice_prefix: string; proposal_prefix: string;
    email_from_name: string | null; email_from_address: string | null;
  };
}) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const result = await updateCompanySettings(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Saved.");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="cs-name">Company Name *</Label>
          <Input id="cs-name" name="company_name" required defaultValue={settings.company_name} />
        </div>
        <div>
          <Label htmlFor="cs-color">Brand Color</Label>
          <Input id="cs-color" name="primary_color" type="color" defaultValue={settings.primary_color} className="h-9" />
        </div>
        <div>
          <Label htmlFor="cs-currency">Default Currency</Label>
          <Input id="cs-currency" name="default_currency" defaultValue={settings.default_currency} />
        </div>
        <div>
          <Label htmlFor="cs-currencies">Supported Currencies (comma separated)</Label>
          <Input id="cs-currencies" name="supported_currencies" defaultValue={settings.supported_currencies.join(", ")} />
        </div>
        <div>
          <Label htmlFor="cs-tax-rate">Tax Rate (%)</Label>
          <Input id="cs-tax-rate" name="tax_rate" type="number" step="0.01" min="0" defaultValue={settings.tax_rate} />
        </div>
        <div>
          <Label htmlFor="cs-tax-label">Tax Label</Label>
          <Input id="cs-tax-label" name="tax_label" defaultValue={settings.tax_label} />
        </div>
        <div>
          <Label htmlFor="cs-inv-prefix">Invoice Prefix</Label>
          <Input id="cs-inv-prefix" name="invoice_prefix" defaultValue={settings.invoice_prefix} />
        </div>
        <div>
          <Label htmlFor="cs-prop-prefix">Proposal Prefix</Label>
          <Input id="cs-prop-prefix" name="proposal_prefix" defaultValue={settings.proposal_prefix} />
        </div>
        <div>
          <Label htmlFor="cs-from-name">Email From Name</Label>
          <Input id="cs-from-name" name="email_from_name" defaultValue={settings.email_from_name ?? ""} placeholder="Devlogicx" />
        </div>
        <div>
          <Label htmlFor="cs-from-addr">Email From Address</Label>
          <Input id="cs-from-addr" name="email_from_address" type="email" defaultValue={settings.email_from_address ?? ""} placeholder="crm@devlogicx.com" />
        </div>
      </div>
      <Button type="submit" disabled={loading}>{loading ? "Saving..." : "Save Settings"}</Button>
    </form>
  );
}

export function AddServiceForm() {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const result = await createService(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Added.");
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <Input name="name" placeholder="New service name" required className="max-w-xs" />
      <Button type="submit" variant="outline" disabled={loading}>Add</Button>
    </form>
  );
}

export function ToggleServiceButton({ id, isActive }: { id: string; isActive: boolean }) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onClick() {
    setLoading(true);
    const fd = new FormData();
    fd.set("id", id);
    fd.set("active", String(!isActive));
    const result = await toggleService(fd);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    router.refresh();
  }

  return (
    <Button variant="outline" className="!px-2 !py-1 !text-xs" disabled={loading} onClick={onClick}>
      {isActive ? "Deactivate" : "Activate"}
    </Button>
  );
}

export function AddDepartmentForm() {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const result = await createDepartment(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Added.");
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <Input name="name" placeholder="New department name" required className="max-w-xs" />
      <Button type="submit" variant="outline" disabled={loading}>Add</Button>
    </form>
  );
}

export function ToggleAutomationButton({ id, isEnabled }: { id: string; isEnabled: boolean }) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onClick() {
    setLoading(true);
    const fd = new FormData();
    fd.set("id", id);
    fd.set("enabled", String(!isEnabled));
    const result = await toggleAutomationRule(fd);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    router.refresh();
  }

  return (
    <Button variant="outline" className="!px-2 !py-1 !text-xs" disabled={loading} onClick={onClick}>
      {isEnabled ? "Disable" : "Enable"}
    </Button>
  );
}
