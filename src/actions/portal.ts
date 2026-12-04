"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePortal } from "@/lib/auth";
import type { ActionResult } from "./auth";

async function getMyClient(): Promise<{ id: string } | null> {
  const session = await requirePortal();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("clients")
    .select("id")
    .eq("portal_user_id", session.userId)
    .maybeSingle();
  return data;
}

export async function createPortalTicket(formData: FormData): Promise<ActionResult & { id?: string }> {
  const session = await requirePortal();
  const client = await getMyClient();
  if (!client) return { error: "Your account is not linked to a client record. Contact your account manager." };

  const subject = String(formData.get("subject") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "technical");
  const priority = String(formData.get("priority") ?? "medium");
  if (!subject) return { error: "Subject is required." };

  const supabase = await createSupabaseServerClient();
  const { data: number, error: numberError } = await supabase.rpc("next_ticket_number");
  if (numberError || !number) return { error: numberError?.message ?? "Could not generate ticket number." };

  const { data, error } = await supabase
    .from("support_tickets")
    .insert({
      ticket_number: number,
      client_id: client.id,
      subject,
      description: description || null,
      category,
      priority,
      status: "open",
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  revalidatePath("/portal/tickets");
  return { success: `Ticket ${number} submitted.`, id: data.id };
}

export async function addPortalTicketMessage(ticketId: string, body: string): Promise<ActionResult> {
  const session = await requirePortal();
  const client = await getMyClient();
  if (!ticketId || !body.trim()) return { error: "Message cannot be empty." };
  if (!client) return { error: "No client record linked." };

  const supabase = await createSupabaseServerClient();
  const { data: ticket } = await supabase
    .from("support_tickets")
    .select("id, status")
    .eq("id", ticketId)
    .eq("client_id", client.id)
    .maybeSingle();
  if (!ticket) return { error: "Ticket not found." };

  const { error } = await supabase.from("ticket_messages").insert({
    ticket_id: ticketId,
    body: body.trim(),
    is_internal: false,
    author_id: session.userId,
  });
  if (error) return { error: error.message };

  await supabase.from("support_tickets").update({ status: "open" }).eq("id", ticketId);

  revalidatePath(`/portal/tickets/${ticketId}`);
  return { success: "Reply sent." };
}
