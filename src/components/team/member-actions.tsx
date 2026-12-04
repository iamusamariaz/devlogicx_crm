"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { setTeamMemberActive, updateTeamMember } from "@/actions/auth";
import { ROLE_LABELS } from "@/lib/rbac";
import type { Profile, UserRole } from "@/lib/types";

export function EditMemberDialog({
  member,
  departments,
}: {
  member: Profile;
  departments: { id: string; name: string }[];
}) {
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
    const result = await updateTeamMember(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { setError(result.error); return; }
    toast("success", result?.success ?? "Member updated.");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <Button variant="outline" className="!px-2 !py-1 !text-xs" onClick={() => setOpen(true)}>Edit</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Edit ${member.full_name}`} wide>
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
          <input type="hidden" name="id" value={member.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="em-name">Full Name *</Label>
              <Input id="em-name" name="full_name" required defaultValue={member.full_name} />
            </div>
            <div>
              <Label htmlFor="em-role">Role *</Label>
              <Select id="em-role" name="role" required defaultValue={member.role}>
                {staffRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="em-title">Job Title</Label>
              <Input id="em-title" name="job_title" defaultValue={member.job_title ?? ""} />
            </div>
            <div>
              <Label htmlFor="em-phone">Phone</Label>
              <Input id="em-phone" name="phone" defaultValue={member.phone ?? ""} />
            </div>
            <div>
              <Label htmlFor="em-dept">Department</Label>
              <Select id="em-dept" name="department_id" defaultValue={member.department_id ?? ""}>
                <option value="">— None —</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="em-status">Employment Status</Label>
              <Select id="em-status" name="employment_status" defaultValue={member.employment_status}>
                <option value="active">Active</option>
                <option value="probation">Probation</option>
                <option value="on_leave">On Leave</option>
                <option value="terminated">Terminated</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="em-skills">Skills (comma separated)</Label>
              <Input id="em-skills" name="skills" defaultValue={(member.skills ?? []).join(", ")} placeholder="React, Node.js, Figma" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Saving..." : "Save Changes"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ToggleActiveButton({ id, isActive }: { id: string; isActive: boolean }) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onClick() {
    if (!isActive && !window.confirm("Reactivate this team member?")) return;
    if (isActive && !window.confirm("Deactivate this team member? They will lose access immediately.")) return;
    setLoading(true);
    const fd = new FormData();
    fd.set("id", id);
    fd.set("active", String(!isActive));
    const result = await setTeamMemberActive(fd);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Updated.");
    router.refresh();
  }

  return (
    <Button variant="outline" className="!px-2 !py-1 !text-xs" disabled={loading} onClick={onClick}>
      {isActive ? "Deactivate" : "Reactivate"}
    </Button>
  );
}
