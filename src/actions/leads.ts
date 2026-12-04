"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";

export interface LeadInput {
  contact_person: string;
  company_name?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  website_url?: string;
  country?: string;
  city?: string;
  industry?: string;
  service_id?: string;
  source?: string;
  estimated_budget?: string;
  expected_value?: string;
  priority?: string;
  status?: string;
  assigned_to?: string;
  next_follow_up?: string;
  notes?: string;
  force?: string;
}

export async function createLead(input: LeadInput): Promise<{ error?: string; id?: string }> {
  const session = await assertPermission("leads.manage");
  const supabase = await createSupabaseServerClient();

  if (input.email) {
    const { data: dup } = await supabase
      .from("leads")
      .select("id, contact_person")
      .ilike("email", input.email)
      .neq("status", "lost")
      .maybeSingle();
    if (dup && !input.force) {
      return { error: `Possible duplicate: a lead for ${dup.contact_person} already exists with this email. Save again to create anyway.` };
    }
  }

  const { data, error } = await supabase
    .from("leads")
    .insert({
      contact_person: input.contact_person,
      company_name: input.company_name || null,
      email: input.email || null,
      phone: input.phone || null,
      whatsapp: input.whatsapp || null,
      website_url: input.website_url || null,
      country: input.country || null,
      city: input.city || null,
      industry: input.industry || null,
      service_id: input.service_id || null,
      source: input.source || "other",
      estimated_budget: input.estimated_budget ? Number(input.estimated_budget) : null,
      expected_value: input.expected_value ? Number(input.expected_value) : null,
      priority: (input.priority as "low") || "medium",
      status: (input.status as "new") || "new",
      assigned_to: input.assigned_to || null,
      next_follow_up: input.next_follow_up || null,
      notes: input.notes || null,
      created_by: session.userId,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await supabase.from("lead_activities").insert({
    lead_id: data.id,
    type: "system",
    subject: "Lead created",
    description: `Lead created by ${session.profile.full_name}`,
    created_by: session.userId,
  });

  if (input.assigned_to) {
    await supabase.from("notifications").insert({
      user_id: input.assigned_to,
      title: "New lead assigned to you",
      body: `${input.contact_person}${input.company_name ? ` — ${input.company_name}` : ""}`,
      link: `/leads/${data.id}`,
      type: "lead",
    });
  }

  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "created", entity_type: "lead", entity_id: data.id,
    metadata: { contact: input.contact_person },
  });

  revalidatePath("/leads");
  revalidatePath("/dashboard");
  return { id: data.id };
}

export async function updateLead(id: string, input: LeadInput): Promise<{ error?: string }> {
  const session = await assertPermission("leads.manage");
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase.from("leads").select("assigned_to").eq("id", id).single();

  const { error } = await supabase
    .from("leads")
    .update({
      contact_person: input.contact_person,
      company_name: input.company_name || null,
      email: input.email || null,
      phone: input.phone || null,
      whatsapp: input.whatsapp || null,
      website_url: input.website_url || null,
      country: input.country || null,
      city: input.city || null,
      industry: input.industry || null,
      service_id: input.service_id || null,
      source: input.source || "other",
      estimated_budget: input.estimated_budget ? Number(input.estimated_budget) : null,
      expected_value: input.expected_value ? Number(input.expected_value) : null,
      priority: (input.priority as "low") || "medium",
      status: (input.status as "new") || "new",
      assigned_to: input.assigned_to || null,
      next_follow_up: input.next_follow_up || null,
      notes: input.notes || null,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  if (input.assigned_to && input.assigned_to !== existing?.assigned_to) {
    await supabase.from("notifications").insert({
      user_id: input.assigned_to,
      title: "Lead assigned to you",
      body: input.contact_person,
      link: `/leads/${id}`,
      type: "lead",
    });
  }

  revalidatePath(`/leads/${id}`);
  revalidatePath("/leads");
  return {};
}

export async function updateLeadStatus(id: string, status: string): Promise<{ error?: string }> {
  const session = await assertPermission("leads.manage");
  const supabase = await createSupabaseServerClient();

  const { data: lead } = await supabase.from("leads").select("status, contact_person").eq("id", id).single();
  if (!lead) return { error: "Lead not found." };
  if (lead.status === status) return {};

  const { error } = await supabase
    .from("leads")
    .update({ status: status as "new" })
    .eq("id", id);
  if (error) return { error: error.message };

  await supabase.from("lead_activities").insert({
    lead_id: id,
    type: "status_change",
    subject: "Status changed",
    description: `${lead.status.replace(/_/g, " ")} → ${status.replace(/_/g, " ")}`,
    created_by: session.userId,
  });

  revalidatePath("/leads");
  revalidatePath(`/leads/${id}`);
  return {};
}

export async function deleteLead(id: string): Promise<{ error?: string }> {
  await assertPermission("leads.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("leads").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/leads");
  redirect("/leads");
}

export async function addLeadActivity(
  leadId: string,
  input: { type: string; subject: string; description: string }
): Promise<{ error?: string }> {
  const session = await assertPermission("leads.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("lead_activities").insert({
    lead_id: leadId,
    type: (input.type as "call") || "note",
    subject: input.subject || null,
    description: input.description,
    created_by: session.userId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/leads/${leadId}`);
  return {};
}

export async function convertLeadToClient(leadId: string): Promise<{ error?: string; clientId?: string }> {
  const session = await assertPermission("clients.manage");
  const supabase = await createSupabaseServerClient();

  const { data: lead } = await supabase.from("leads").select("*").eq("id", leadId).single();
  if (!lead) return { error: "Lead not found." };
  if (lead.converted_client_id) return { error: "Lead is already converted." };

  const { data: client, error } = await supabase
    .from("clients")
    .insert({
      name: lead.contact_person,
      company_name: lead.company_name,
      email: lead.email ?? "",
      phone: lead.phone,
      whatsapp: lead.whatsapp,
      website: lead.website_url,
      country: lead.country,
      city: lead.city,
      industry: lead.industry,
      account_manager_id: lead.assigned_to,
      lead_id: lead.id,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  await supabase.from("leads").update({ status: "won", converted_client_id: client.id }).eq("id", leadId);
  await supabase.from("lead_activities").insert({
    lead_id: leadId, type: "system", subject: "Converted to client",
    description: "Lead converted into a client record", created_by: session.userId,
  });
  await supabase.from("client_activities").insert({
    client_id: client.id, type: "system", subject: "Client created",
    description: "Converted from lead", created_by: session.userId,
  });
  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "converted", entity_type: "lead", entity_id: leadId,
    metadata: { client_id: client.id },
  });

  revalidatePath("/clients");
  revalidatePath("/leads");
  return { clientId: client.id };
}
