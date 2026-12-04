"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission, requireSession } from "@/lib/auth";
import type { ActionResult } from "./auth";

export interface TicketInput {
  client_id: string;
  project_id?: string;
  subject: string;
  description?: string;
  category?: string;
  priority: string;
  assigned_to?: string;
}

function slug(v: string | undefined | null): string | undefined {
  const s = (v ?? "").trim();
  return s === "" ? undefined : s;
}

export async function createTicket(input: TicketInput): Promise<ActionResult & { id?: string }> {
  const session = await requireSession();
  await assertPermission("tickets.view");

  if (!input.subject?.trim()) return { error: "Subject is required." };
  if (!input.client_id) return { error: "Client is required." };

  const supabase = await createSupabaseServerClient();
  const { data: number, error: numberError } = await supabase.rpc("next_ticket_number");
  if (numberError || !number) return { error: numberError?.message ?? "Could not generate ticket number." };

  const { data, error } = await supabase
    .from("support_tickets")
    .insert({
      ticket_number: number,
      client_id: input.client_id,
      project_id: slug(input.project_id) ?? null,
      subject: input.subject.trim(),
      description: input.description?.trim() || null,
      category: slug(input.category) ?? null,
      priority: input.priority || "medium",
      assigned_to: slug(input.assigned_to) ?? null,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  if (slug(input.assigned_to)) {
    await supabase.from("notifications").insert({
      user_id: slug(input.assigned_to),
      title: "Ticket assigned to you",
      body: input.subject.trim(),
      link: `/tickets/${data.id}`,
    });
  }

  revalidatePath("/tickets");
  return { success: `Ticket ${number} created.`, id: data.id };
}

export async function updateTicket(id: string, patch: {
  status?: string;
  priority?: string;
  assigned_to?: string | null;
  project_id?: string | null;
}): Promise<ActionResult> {
  await assertPermission("tickets.manage");
  if (!id) return { error: "Ticket id is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("support_tickets").update(patch).eq("id", id);
  if (error) return { error: error.message };

  if (patch.assigned_to) {
    const { data: ticket } = await supabase.from("support_tickets").select("subject").eq("id", id).single();
    await supabase.from("notifications").insert({
      user_id: patch.assigned_to,
      title: "Ticket assigned to you",
      body: ticket?.subject ?? "",
      link: `/tickets/${id}`,
    });
  }

  revalidatePath(`/tickets/${id}`);
  revalidatePath("/tickets");
  return { success: "Ticket updated." };
}

export async function addTicketMessage(
  ticketId: string,
  body: string,
  isInternal: boolean
): Promise<ActionResult> {
  const session = await requireSession();
  if (!ticketId) return { error: "Ticket id is required." };
  if (!body.trim()) return { error: "Message cannot be empty." };

  const supabase = await createSupabaseServerClient();
  const isStaff = session.profile.role !== "client";
  if (isInternal && !isStaff) return { error: "Not allowed." };
  if (!isStaff) await assertPermission("tickets.view");

  const { data: ticket } = await supabase
    .from("support_tickets")
    .select("id, assigned_to, status, first_response_at, created_by")
    .eq("id", ticketId)
    .maybeSingle();
  if (!ticket) return { error: "Ticket not found." };

  const { error } = await supabase.from("ticket_messages").insert({
    ticket_id: ticketId,
    body: body.trim(),
    is_internal: isInternal,
    author_id: session.userId,
  });
  if (error) return { error: error.message };

  if (!isStaff) {
    await supabase.from("support_tickets").update({ status: "open" }).eq("id", ticketId);
  } else if (!ticket.first_response_at && !isInternal) {
    await supabase.from("support_tickets").update({ first_response_at: new Date().toISOString() }).eq("id", ticketId);
  }

  if (isInternal && ticket.assigned_to && ticket.assigned_to !== session.userId) {
    await supabase.from("notifications").insert({
      user_id: ticket.assigned_to,
      title: "New internal note on a ticket",
      body: body.trim().slice(0, 120),
      link: `/tickets/${ticketId}`,
    });
  }

  revalidatePath(`/tickets/${ticketId}`);
  return { success: "Message added." };
}

export async function deleteTicket(id: string): Promise<ActionResult> {
  await assertPermission("tickets.manage");
  if (!id) return { error: "Ticket id is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("support_tickets").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/tickets");
  return { success: "Ticket deleted." };
}
