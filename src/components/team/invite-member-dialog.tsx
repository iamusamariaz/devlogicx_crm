"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { inviteTeamMember } from "@/actions/auth";
import { ROLE_LABELS } from "@/lib/rbac";
import type { UserRole } from "@/lib/types";

export function InviteMemberDialog({ departments }: { departments: { id: string; name: string }[] }) {
  const staffRoles: UserRole[] = ["super_admin", "admin", "sales_manager", "sales_rep", "project_manager", "developer", "designer", "accountant"];
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await inviteTeamMember(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { setError(result.error); return; }
    toast("success", result?.success ?? "Invitation sent.");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Invite Member</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Invite Team Member" description="An invitation email with a set-password link will be sent.">
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="tm-name">Full Name *</Label>
              <Input id="tm-name" name="full_name" required placeholder="e.g. Ali Raza" />
            </div>
            <div>
              <Label htmlFor="tm-email">Work Email *</Label>
              <Input id="tm-email" name="email" type="email" required placeholder="name@devlogicx.com" />
            </div>
            <div>
              <Label htmlFor="tm-role">Role *</Label>
              <Select id="tm-role" name="role" required defaultValue="developer">
                {staffRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="tm-title">Job Title</Label>
              <Input id="tm-title" name="job_title" placeholder="e.g. Senior React Developer" />
            </div>
            <div>
              <Label htmlFor="tm-dept">Department</Label>
              <Select id="tm-dept" name="department_id" defaultValue="">
                <option value="">— None —</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Sending..." : "Send Invite"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
