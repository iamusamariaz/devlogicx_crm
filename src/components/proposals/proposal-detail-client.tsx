"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Printer, Send, FolderKanban, Trash2, Check, X, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { setProposalStatus, deleteProposal, convertProposalToProject } from "@/actions/proposals";
import { PROPOSAL_STATUSES } from "@/lib/types";
import { titleCase } from "@/lib/utils";

export function ProposalDetailActions({
  proposalId,
  status,
  clientId,
  total,
  canManage,
}: {
  proposalId: string;
  status: string;
  clientId: string | null;
  total: number;
  canManage: boolean;
}) {
  const [convertOpen, setConvertOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onStatus(s: string) {
    setBusy(true);
    const res = await setProposalStatus(proposalId, s);
    setBusy(false);
    if (res?.error) toast("error", res.error);
    else { toast("success", `Proposal marked as ${s}.`); router.refresh(); }
  }

  async function onConvert(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const fd = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const res = await convertProposalToProject(proposalId, {
      client_id: fd.client_id,
      name: fd.name,
      final_price: fd.final_price,
      deadline: fd.deadline,
    });
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Project created from proposal.");
    router.push(`/projects/${res.projectId}`);
    router.refresh();
  }

  async function onDelete() {
    setBusy(true);
    const res = await deleteProposal(proposalId);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    router.push("/proposals");
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      {canManage && (
        <Select value={status} onChange={(e) => onStatus(e.target.value)} className="w-40">
          {PROPOSAL_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
      )}
      {canManage && status === "draft" && (
        <Button onClick={() => onStatus("sent")} loading={busy}><Send className="h-4 w-4" /> Mark as Sent</Button>
      )}
      {canManage && status === "sent" && (
        <Button variant="outline" onClick={() => onStatus("viewed")} loading={busy}><Eye className="h-4 w-4" /> Mark Viewed</Button>
      )}
      {canManage && status !== "accepted" && (
        <Button variant="success" onClick={() => onStatus("accepted")} loading={busy}><Check className="h-4 w-4" /> Accept</Button>
      )}
      {canManage && status !== "rejected" && (
        <Button variant="outline" onClick={() => onStatus("rejected")} loading={busy}><X className="h-4 w-4" /> Reject</Button>
      )}
      {canManage && status === "accepted" && (
        <Button onClick={() => setConvertOpen(true)}><FolderKanban className="h-4 w-4" /> Convert to Project</Button>
      )}
      <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / PDF</Button>
      {canManage && <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}

      <Dialog open={convertOpen} onClose={() => setConvertOpen(false)} title="Convert Proposal to Project">
        <form onSubmit={onConvert} className="space-y-4">
          {!clientId && (
            <div>
              <Label htmlFor="c-client">Client *</Label>
              <p className="text-xs text-danger">This proposal is linked to a lead, not a client. Convert the lead to a client first.</p>
            </div>
          )}
          {clientId && (
            <>
              <input type="hidden" name="client_id" value={clientId} />
              <div>
                <Label htmlFor="c-name">Project Name *</Label>
                <Input id="c-name" name="name" required placeholder="Project name" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="c-price">Final Price (USD) *</Label>
                  <Input id="c-price" name="final_price" type="number" min="0" step="any" required defaultValue={total.toFixed(2)} />
                </div>
                <div>
                  <Label htmlFor="c-deadline">Deadline</Label>
                  <Input id="c-deadline" name="deadline" type="date" />
                </div>
              </div>
            </>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={busy} disabled={!clientId}>Create Project</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Proposal">
        <p className="mb-4 text-sm text-muted">Delete this proposal? This cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onDelete}>Delete</Button>
        </div>
      </Dialog>
    </div>
  );
}
