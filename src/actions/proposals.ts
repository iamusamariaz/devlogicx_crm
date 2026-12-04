"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";

export interface ProposalInput {
  title: string;
  client_id?: string;
  lead_id?: string;
  services?: string;
  scope_of_work?: string;
  deliverables?: string;
  timeline_text?: string;
  payment_terms?: string;
  valid_until?: string;
  terms?: string;
  status?: string;
  items: { description: string; quantity: number; unit_price: number }[];
}

function computeTotal(items: ProposalInput["items"]) {
  return items.reduce((acc, it) => acc + it.quantity * it.unit_price, 0);
}

async function saveItems(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, proposalId: string, items: ProposalInput["items"]) {
  await supabase.from("proposal_items").delete().eq("proposal_id", proposalId);
  const rows = items
    .filter((it) => it.description.trim())
    .map((it, i) => ({
      proposal_id: proposalId,
      description: it.description,
      quantity: it.quantity || 1,
      unit_price: it.unit_price || 0,
      position: i + 1,
    }));
  if (rows.length > 0) await supabase.from("proposal_items").insert(rows);
}

export async function createProposal(input: ProposalInput): Promise<{ error?: string; id?: string }> {
  const session = await assertPermission("proposals.manage");
  const supabase = await createSupabaseServerClient();

  const items = input.items.filter((it) => it.description.trim());
  if (items.length === 0) return { error: "Add at least one line item." };
  if (!input.client_id && !input.lead_id) return { error: "Select a client or a lead." };

  const { data: number, error: rpcError } = await supabase.rpc("next_proposal_number");
  if (rpcError) return { error: `Failed to generate proposal number: ${rpcError.message}` };

  const { data, error } = await supabase
    .from("proposals")
    .insert({
      proposal_number: number,
      title: input.title,
      client_id: input.client_id || null,
      lead_id: input.lead_id || null,
      services: input.services || null,
      scope_of_work: input.scope_of_work || null,
      deliverables: input.deliverables || null,
      timeline_text: input.timeline_text || null,
      payment_terms: input.payment_terms || null,
      valid_until: input.valid_until || null,
      terms: input.terms || null,
      status: "draft",
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  await saveItems(supabase, data.id, items);
  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "created", entity_type: "proposal", entity_id: data.id,
    metadata: { proposal_number: number },
  });

  revalidatePath("/proposals");
  return { id: data.id };
}

export async function updateProposal(id: string, input: ProposalInput): Promise<{ error?: string }> {
  await assertPermission("proposals.manage");
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase.from("proposals").select("status").eq("id", id).single();
  if ((existing as { status: string } | null)?.status !== "draft") {
    return { error: "Only draft proposals can be edited." };
  }

  const { error } = await supabase
    .from("proposals")
    .update({
      title: input.title,
      client_id: input.client_id || null,
      lead_id: input.lead_id || null,
      services: input.services || null,
      scope_of_work: input.scope_of_work || null,
      deliverables: input.deliverables || null,
      timeline_text: input.timeline_text || null,
      payment_terms: input.payment_terms || null,
      valid_until: input.valid_until || null,
      terms: input.terms || null,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  await saveItems(supabase, id, input.items);
  revalidatePath(`/proposals/${id}`);
  return {};
}

export async function setProposalStatus(id: string, status: string): Promise<{ error?: string }> {
  const session = await assertPermission("proposals.manage");
  const supabase = await createSupabaseServerClient();

  const { data: proposal } = await supabase.from("proposals").select("id, client_id, lead_id, title, status").eq("id", id).single();
  if (!proposal) return { error: "Proposal not found." };
  const p = proposal as unknown as { id: string; client_id: string | null; lead_id: string | null; title: string; status: string };

  const { error } = await supabase
    .from("proposals")
    .update({
      status: status as "sent",
      sent_at: status === "sent" ? new Date().toISOString() : undefined,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  if (p.client_id) {
    await supabase.from("client_activities").insert({
      client_id: p.client_id, type: "system", subject: "Proposal updated",
      description: `${p.title} marked as ${status.replace(/_/g, " ")}`, created_by: session.userId,
    });
  }

  revalidatePath(`/proposals/${id}`);
  revalidatePath("/proposals");
  return {};
}

export async function deleteProposal(id: string): Promise<{ error?: string }> {
  await assertPermission("proposals.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("proposals").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/proposals");
  return {};
}

export async function convertProposalToProject(
  proposalId: string,
  input: { client_id: string; name: string; final_price: string; deadline?: string }
): Promise<{ error?: string; projectId?: string }> {
  const session = await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();

  const { data: proposal } = await supabase.from("proposals").select("id, title, status").eq("id", proposalId).single();
  if (!proposal) return { error: "Proposal not found." };
  if ((proposal as { status: string }).status !== "accepted") {
    return { error: "Only accepted proposals can be converted into projects." };
  }

  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      name: input.name,
      client_id: input.client_id,
      description: (proposal as { title: string }).title,
      final_price: Number(input.final_price) || 0,
      status: "planning",
      deadline: input.deadline || null,
      proposal_id: proposalId,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  revalidatePath("/projects");
  return { projectId: project.id };
}
