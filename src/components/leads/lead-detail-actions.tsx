"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { deleteLead, updateLeadStatus, addLeadActivity, convertLeadToClient, type LeadInput } from "@/actions/leads";
import { LeadForm } from "./lead-form";
import { LEAD_STATUSES, type Lead, type Service, type Profile } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function LeadDetailActions({
  lead,
  services,
  salespeople,
  canManage,
  canConvert,
}: {
  lead: Lead;
  services: Service[];
  salespeople: Pick<Profile, "id" | "full_name" | "role">[];
  canManage: boolean;
  canConvert: boolean;
}) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [convertOpen, setConvertOpen] = React.useState(false);
  const [activityOpen, setActivityOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onDelete() {
    setBusy(true);
    const res = await deleteLead(lead.id);
    setBusy(false);
    if (res?.error) toast("error", res.error);
  }

  async function onConvert() {
    setBusy(true);
    const res = await convertLeadToClient(lead.id);
    setBusy(false);
    if (res.error) { toast("error", res.error); return; }
    toast("success", "Lead converted to client.");
    setConvertOpen(false);
    router.push(`/clients/${res.clientId}`);
    router.refresh();
  }

  async function onStatusChange(status: string) {
    const res = await updateLeadStatus(lead.id, status);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Status updated."); router.refresh(); }
  }

  async function onAddActivity(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const res = await addLeadActivity(lead.id, {
      type: String(fd.get("type") ?? "note"),
      subject: String(fd.get("subject") ?? ""),
      description: String(fd.get("description") ?? ""),
    });
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Activity logged.");
    setActivityOpen(false);
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {canManage && (
          <Select value={lead.status} onChange={(e) => onStatusChange(e.target.value)} className="w-40">
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
        )}
        <Button variant="outline" onClick={() => setActivityOpen(true)}>Log Activity</Button>
        {canConvert && !lead.converted_client_id && (
          <Button variant="success" onClick={() => setConvertOpen(true)}>
            <ArrowRightLeft className="h-4 w-4" /> Convert to Client
          </Button>
        )}
        {canManage && (
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
          </>
        )}
      </div>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit Lead" wide>
        <LeadForm
          services={services}
          salespeople={salespeople}
          leadId={lead.id}
          initial={{
            contact_person: lead.contact_person,
            company_name: lead.company_name ?? "",
            email: lead.email ?? "",
            phone: lead.phone ?? "",
            whatsapp: lead.whatsapp ?? "",
            website_url: lead.website_url ?? "",
            country: lead.country ?? "",
            city: lead.city ?? "",
            industry: lead.industry ?? "",
            service_id: lead.service_id ?? "",
            source: lead.source,
            estimated_budget: lead.estimated_budget != null ? String(lead.estimated_budget) : "",
            expected_value: lead.expected_value != null ? String(lead.expected_value) : "",
            priority: lead.priority,
            status: lead.status,
            assigned_to: lead.assigned_to ?? "",
            next_follow_up: lead.next_follow_up ?? "",
            notes: lead.notes ?? "",
          }}
        />
      </Dialog>

      <Dialog open={activityOpen} onClose={() => setActivityOpen(false)} title="Log Activity">
        <form onSubmit={onAddActivity} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="act-type">Type</Label>
              <Select id="act-type" name="type" defaultValue="call">
                {["call", "email", "whatsapp", "meeting", "follow_up", "note"].map((t) => (
                  <option key={t} value={t}>{titleCase(t)}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="act-subject">Subject</Label>
              <Input id="act-subject" name="subject" placeholder="e.g. Intro call" />
            </div>
          </div>
          <div>
            <Label htmlFor="act-desc">Description *</Label>
            <Textarea id="act-desc" name="description" rows={4} required placeholder="What was discussed?" />
          </div>
          <div className="flex justify-end"><Button type="submit" loading={busy}>Save Activity</Button></div>
        </form>
      </Dialog>

      <Dialog open={convertOpen} onClose={() => setConvertOpen(false)} title="Convert Lead to Client" description="This creates a client record and marks the lead as Won.">
        <p className="mb-4 text-sm text-muted">
          Convert <strong>{lead.contact_person}</strong>
          {lead.company_name ? ` (${lead.company_name})` : ""} into a client? Client contact details will be copied from this lead.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConvertOpen(false)}>Cancel</Button>
          <Button variant="success" loading={busy} onClick={onConvert}>Convert</Button>
        </div>
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Lead" description="This action cannot be undone.">
        <p className="mb-4 text-sm text-muted">Are you sure you want to delete the lead for <strong>{lead.contact_person}</strong>? All activities will be removed.</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onDelete}>Delete</Button>
        </div>
      </Dialog>
    </>
  );
}
