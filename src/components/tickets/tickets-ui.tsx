"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createTicket, addTicketMessage, updateTicket, deleteTicket, type TicketInput } from "@/actions/tickets";
import { TICKET_STATUSES, PRIORITIES } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function NewTicketDialog({
  clients,
  projects,
  members,
}: {
  clients: { id: string; label: string }[];
  projects: { id: string; label: string }[];
  members: { id: string; label: string }[];
}) {
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const input: TicketInput = {
      client_id: String(fd.get("client_id") ?? ""),
      project_id: String(fd.get("project_id") ?? ""),
      subject: String(fd.get("subject") ?? ""),
      description: String(fd.get("description") ?? ""),
      category: String(fd.get("category") ?? ""),
      priority: String(fd.get("priority") ?? "medium"),
      assigned_to: String(fd.get("assigned_to") ?? ""),
    };
    const result = await createTicket(input);
    setLoading(false);
    if (result?.error) { setError(result.error); return; }
    toast("success", result?.success ?? "Ticket created.");
    setOpen(false);
    router.push(`/tickets/${result?.id}`);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>New Ticket</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="New Support Ticket" wide>
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="tk-subject">Subject *</Label>
              <Input id="tk-subject" name="subject" required placeholder="Brief summary of the issue" />
            </div>
            <div>
              <Label htmlFor="tk-client">Client *</Label>
              <Select id="tk-client" name="client_id" required defaultValue="">
                <option value="">Select a client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="tk-project">Project</Label>
              <Select id="tk-project" name="project_id" defaultValue="">
                <option value="">— None —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="tk-category">Category</Label>
              <Select id="tk-category" name="category" defaultValue="technical">
                <option value="technical">Technical</option>
                <option value="billing">Billing</option>
                <option value="maintenance">Maintenance</option>
                <option value="seo">SEO</option>
                <option value="hosting">Hosting</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="tk-priority">Priority *</Label>
              <Select id="tk-priority" name="priority" defaultValue="medium">
                {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="tk-assigned">Assign To</Label>
              <Select id="tk-assigned" name="assigned_to" defaultValue="">
                <option value="">— Unassigned —</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="tk-desc">Description</Label>
              <Textarea id="tk-desc" name="description" rows={4} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? "Creating..." : "Create Ticket"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function DeleteTicketButton({ id }: { id: string }) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onClick() {
    if (!window.confirm("Delete this ticket and all its messages?")) return;
    setLoading(true);
    const result = await deleteTicket(id);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", "Ticket deleted.");
    router.push("/tickets");
  }

  return <Button variant="danger" disabled={loading} onClick={onClick}>Delete</Button>;
}

export function TicketControls({
  ticketId,
  status,
  priority,
  assignedTo,
  members,
  canManage,
}: {
  ticketId: string;
  status: string;
  priority: string;
  assignedTo: string | null;
  members: { id: string; label: string }[];
  canManage: boolean;
}) {
  const { toast } = useToast();
  const router = useRouter();

  async function patch(patchValues: Record<string, string | null>) {
    const result = await updateTicket(ticketId, patchValues);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Updated.");
    router.refresh();
  }

  if (!canManage) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Status"
        defaultValue={status}
        onChange={(e) => patch({ status: e.target.value })}
        className="!w-auto !py-1 !text-xs"
      >
        {TICKET_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
      </Select>
      <Select
        aria-label="Priority"
        defaultValue={priority}
        onChange={(e) => patch({ priority: e.target.value })}
        className="!w-auto !py-1 !text-xs"
      >
        {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
      </Select>
      <Select
        aria-label="Assigned to"
        defaultValue={assignedTo ?? ""}
        onChange={(e) => patch({ assigned_to: e.target.value || null })}
        className="!w-auto !py-1 !text-xs"
      >
        <option value="">— Unassigned —</option>
        {members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </Select>
    </div>
  );
}

export function TicketReplyForm({ ticketId, canNote }: { ticketId: string; canNote: boolean }) {
  const [body, setBody] = React.useState("");
  const [internal, setInternal] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    const result = await addTicketMessage(ticketId, body, internal);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    setBody("");
    toast("success", "Reply posted.");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder={canNote ? "Write a reply... (toggle below for an internal note)" : "Write a reply..."}
        required
      />
      <div className="flex items-center justify-between">
        {canNote ? (
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Internal note (not visible to client)
          </label>
        ) : <span />}
        <Button type="submit" disabled={loading}>{loading ? "Posting..." : "Post Reply"}</Button>
      </div>
    </form>
  );
}
