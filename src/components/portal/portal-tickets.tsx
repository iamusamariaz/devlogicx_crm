"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createPortalTicket, addPortalTicketMessage } from "@/actions/portal";

export function NewPortalTicketForm() {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const result = await createPortalTicket(new FormData(e.currentTarget));
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", result?.success ?? "Request submitted.");
    (e.target as HTMLFormElement).reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <Label htmlFor="pt-subject">Subject *</Label>
        <Input id="pt-subject" name="subject" required placeholder="Brief summary" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="pt-category">Category</Label>
          <Select id="pt-category" name="category" defaultValue="technical">
            <option value="technical">Technical</option>
            <option value="billing">Billing</option>
            <option value="maintenance">Maintenance</option>
            <option value="seo">SEO</option>
            <option value="hosting">Hosting</option>
            <option value="other">Other</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="pt-priority">Priority</Label>
          <Select id="pt-priority" name="priority" defaultValue="medium">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor="pt-desc">Description</Label>
        <Textarea id="pt-desc" name="description" rows={4} />
      </div>
      <Button type="submit" disabled={loading} className="w-full">{loading ? "Submitting..." : "Submit Request"}</Button>
    </form>
  );
}

export function PortalReplyForm({ ticketId }: { ticketId: string }) {
  const [body, setBody] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setLoading(true);
    const result = await addPortalTicketMessage(ticketId, body);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    setBody("");
    toast("success", "Reply sent.");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder="Write a reply..." required />
      <Button type="submit" disabled={loading}>{loading ? "Sending..." : "Send Reply"}</Button>
    </form>
  );
}
