"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Pencil, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { deleteClient, updateClientNotes, enablePortalAccess, type ClientInput } from "@/actions/clients";
import { ClientForm } from "./client-form";
import type { Profile } from "@/lib/types";

export function ClientDetailActions({
  client,
  managers,
  canManage,
  canPortal,
}: {
  client: { id: string; name: string; portal_user_id: string | null } & Partial<ClientInput>;
  managers: Pick<Profile, "id" | "full_name">[];
  canManage: boolean;
  canPortal: boolean;
}) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [portalOpen, setPortalOpen] = React.useState(false);
  const [notes, setNotes] = React.useState(client.notes ?? "");
  const [savingNotes, setSavingNotes] = React.useState(false);
  const [portalPassword, setPortalPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function saveNotes() {
    setSavingNotes(true);
    const res = await updateClientNotes(client.id, notes);
    setSavingNotes(false);
    if (res?.error) toast("error", res.error);
    else { toast("success", "Notes saved."); router.refresh(); }
  }

  async function onDelete() {
    setBusy(true);
    const res = await deleteClient(client.id);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    router.push("/clients");
    router.refresh();
  }

  async function onPortal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await enablePortalAccess(client.id, portalPassword);
    setBusy(false);
    if (res?.error) { toast("error", res.error); return; }
    toast("success", "Portal access enabled.");
    setPortalOpen(false);
    router.refresh();
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canPortal && (
          <Button variant={client.portal_user_id ? "secondary" : "outline"} onClick={() => setPortalOpen(true)}>
            <KeyRound className="h-4 w-4" /> {client.portal_user_id ? "Reset portal password" : "Enable portal access"}
          </Button>
        )}
        {canManage && (
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
          </>
        )}
      </div>

      {canManage && (
        <div className="mt-6">
          <Label>Internal Notes</Label>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} />
          <div className="mt-2 flex justify-end">
            <Button size="sm" variant="secondary" loading={savingNotes} onClick={saveNotes}>
              <Save className="h-3.5 w-3.5" /> Save Notes
            </Button>
          </div>
        </div>
      )}

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit Client" wide>
        <ClientForm managers={managers} clientId={client.id} initial={client as ClientInput} />
      </Dialog>

      <Dialog open={portalOpen} onClose={() => setPortalOpen(false)} title="Client Portal Access" description="Creates a login for this client with read-only portal access.">
        <form onSubmit={onPortal} className="space-y-4">
          <p className="text-xs text-muted">
            Login email: <strong>{client.email}</strong>{client.portal_user_id ? " (existing portal user)" : ""}
          </p>
          <div>
            <Label htmlFor="portal-pw">{client.portal_user_id ? "New Password" : "Initial Password"} *</Label>
            <Input id="portal-pw" type="password" minLength={8} required value={portalPassword} onChange={(e) => setPortalPassword(e.target.value)} placeholder="Min 8 characters" />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={busy}>{client.portal_user_id ? "Reset password" : "Create portal user"}</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Client" description="This action cannot be undone.">
        <p className="mb-4 text-sm text-muted">
          Delete <strong>{client.name}</strong>? Projects, invoices and files linked to this client will also be removed (invoices with payments are kept and must be archived first).
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} onClick={onDelete}>Delete</Button>
        </div>
      </Dialog>
    </>
  );
}
