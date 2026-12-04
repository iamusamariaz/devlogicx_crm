"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  updateProjectStatus, deleteProject, addMilestone, toggleMilestone, deleteMilestone,
  addProjectMember, removeProjectMember, addProjectComment,
} from "@/actions/projects";
import { ProjectForm } from "./project-form";
import { PROJECT_STATUSES, type Project, type Client, type Service, type Profile } from "@/lib/types";
import { titleCase, formatDate, formatDateTime, relName } from "@/lib/utils";

export function ProjectDetailClient({
  project,
  clients,
  services,
  managers,
  members,
  milestones,
  comments,
  staff,
  canManage,
}: {
  project: Project & { description?: string | null; notes?: string | null };
  clients: Pick<Client, "id" | "name" | "company_name">[];
  services: Service[];
  managers: Pick<Profile, "id" | "full_name">[];
  members: { user_id: string; role_on_project: string | null; profiles?: { full_name: string } | null }[];
  milestones: { id: string; title: string; due_date: string | null; completed_at: string | null }[];
  comments: { id: string; body: string; created_at: string; profiles?: { full_name: string } | null }[];
  staff: Pick<Profile, "id" | "full_name">[];
  canManage: boolean;
}) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [memberOpen, setMemberOpen] = React.useState(false);
  const [msOpen, setMsOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [comment, setComment] = React.useState("");
  const [memberId, setMemberId] = React.useState("");
  const [memberRole, setMemberRole] = React.useState("");
  const { toast } = useToast();
  const router = useRouter();

  async function onStatus(status: string) {
    const res = await updateProjectStatus(project.id, status);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Status updated."); router.refresh(); }
  }

  async function onAddMilestone(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const res = await addMilestone(project.id, String(fd.get("title") ?? ""), String(fd.get("due_date") ?? ""));
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Milestone added.");
    setMsOpen(false);
    router.refresh();
  }

  async function onToggleMilestone(id: string, done: boolean) {
    const res = await toggleMilestone(id, done);
    if (res?.error) toast("error", res.error);
    else router.refresh();
  }

  async function onDeleteMilestone(id: string) {
    const res = await deleteMilestone(id, project.id);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Milestone removed."); router.refresh(); }
  }

  async function onAddMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!memberId) return;
    setBusy(true);
    const res = await addProjectMember(project.id, memberId, memberRole);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Team member added.");
    setMemberOpen(false);
    setMemberId("");
    router.refresh();
  }

  async function onRemoveMember(userId: string) {
    const res = await removeProjectMember(project.id, userId);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Member removed."); router.refresh(); }
  }

  async function onComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setBusy(true);
    const res = await addProjectComment(project.id, comment.trim());
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    setComment("");
    router.refresh();
  }

  async function onDelete() {
    setBusy(true);
    const res = await deleteProject(project.id);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    router.push("/projects");
    router.refresh();
  }

  const done = milestones.filter((m) => m.completed_at).length;

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {canManage ? (
          <Select value={project.status} onChange={(e) => onStatus(e.target.value)} className="w-44">
            {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        ) : null}
        <Button variant="outline" onClick={() => setMsOpen(true)}><Plus className="h-4 w-4" /> Milestone</Button>
        {canManage && <Button variant="outline" onClick={() => setMemberOpen(true)}><Plus className="h-4 w-4" /> Team Member</Button>}
        {canManage && <Button variant="outline" onClick={() => setEditOpen(true)}>Edit</Button>}
        {canManage && <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}
      </div>

      <Dialog open={msOpen} onClose={() => setMsOpen(false)} title="Add Milestone">
        <form onSubmit={onAddMilestone} className="space-y-4">
          <div>
            <Label htmlFor="ms-title">Milestone Title *</Label>
            <Input id="ms-title" name="title" required placeholder="e.g. Design approved" />
          </div>
          <div>
            <Label htmlFor="ms-due">Due Date</Label>
            <Input id="ms-due" name="due_date" type="date" />
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}>Add Milestone</Button></div>
        </form>
      </Dialog>

      <Dialog open={memberOpen} onClose={() => setMemberOpen(false)} title="Add Team Member">
        <form onSubmit={onAddMember} className="space-y-4">
          <div>
            <Label htmlFor="member-id">Team Member *</Label>
            <Select id="member-id" value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
              <option value="">— Select —</option>
              {staff.filter((s) => !members.some((m) => m.user_id === s.id)).map((s) => (
                <option key={s.id} value={s.id}>{s.full_name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="member-role">Role on Project</Label>
            <Input id="member-role" value={memberRole} onChange={(e) => setMemberRole(e.target.value)} placeholder="e.g. Frontend Developer" />
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}>Add Member</Button></div>
        </form>
      </Dialog>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit Project" wide>
        <ProjectForm clients={clients} services={services} managers={managers} projectId={project.id} initial={{
          name: project.name,
          client_id: project.client_id,
          description: project.description ?? "",
          service_id: project.service_id ?? "",
          project_manager_id: project.project_manager_id ?? "",
          start_date: project.start_date ?? "",
          deadline: project.deadline ?? "",
          estimated_budget: project.estimated_budget != null ? String(project.estimated_budget) : "",
          final_price: String(project.final_price ?? ""),
          currency: project.currency,
          status: project.status,
          priority: project.priority,
          progress: String(project.progress),
          notes: project.notes ?? "",
        }} />
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Project" description="This action cannot be undone.">
        <p className="mb-4 text-sm text-muted">Delete <strong>{project.name}</strong>? Tasks, milestones and files linked to this project will be removed.</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onDelete}>Delete</Button>
        </div>
      </Dialog>
    </div>
  );
}
