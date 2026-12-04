"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";

export interface ClientInput {
  name: string;
  company_name?: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  website?: string;
  country?: string;
  city?: string;
  billing_address?: string;
  registration_details?: string;
  industry?: string;
  client_type?: string;
  status?: string;
  account_manager_id?: string;
  notes?: string;
}

export async function createClient(input: ClientInput): Promise<{ error?: string; id?: string }> {
  const session = await assertPermission("clients.manage");
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("clients")
    .insert({
      name: input.name,
      company_name: input.company_name || null,
      email: input.email,
      phone: input.phone || null,
      whatsapp: input.whatsapp || null,
      website: input.website || null,
      country: input.country || null,
      city: input.city || null,
      billing_address: input.billing_address || null,
      registration_details: input.registration_details || null,
      industry: input.industry || null,
      client_type: (input.client_type as "business") || "business",
      status: (input.status as "active") || "active",
      account_manager_id: input.account_manager_id || null,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  await supabase.from("client_activities").insert({
    client_id: data.id, type: "system", subject: "Client created",
    description: `Client created by ${session.profile.full_name}`, created_by: session.userId,
  });
  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "created", entity_type: "client", entity_id: data.id,
    metadata: { name: input.name },
  });

  revalidatePath("/clients");
  revalidatePath("/dashboard");
  return { id: data.id };
}

export async function updateClient(id: string, input: ClientInput): Promise<{ error?: string }> {
  await assertPermission("clients.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("clients")
    .update({
      name: input.name,
      company_name: input.company_name || null,
      email: input.email,
      phone: input.phone || null,
      whatsapp: input.whatsapp || null,
      website: input.website || null,
      country: input.country || null,
      city: input.city || null,
      billing_address: input.billing_address || null,
      registration_details: input.registration_details || null,
      industry: input.industry || null,
      client_type: (input.client_type as "business") || "business",
      status: (input.status as "active") || "active",
      account_manager_id: input.account_manager_id || null,
      notes: input.notes || null,
    })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/clients/${id}`);
  revalidatePath("/clients");
  return {};
}

export async function deleteClient(id: string): Promise<{ error?: string }> {
  await assertPermission("clients.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/clients");
  return {};
}

export async function addClientActivity(
  clientId: string,
  input: { type: string; subject: string; description: string }
): Promise<{ error?: string }> {
  const session = await assertPermission("clients.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("client_activities").insert({
    client_id: clientId,
    type: (input.type as "call") || "note",
    subject: input.subject || null,
    description: input.description,
    created_by: session.userId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/clients/${clientId}`);
  return {};
}

export async function updateClientNotes(id: string, notes: string): Promise<{ error?: string }> {
  await assertPermission("clients.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("clients").update({ notes }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/clients/${id}`);
  return {};
}

export async function enablePortalAccess(clientId: string, password: string): Promise<{ error?: string }> {
  const session = await assertPermission("team.manage");
  const supabase = await createSupabaseServerClient();

  const { data: client } = await supabase.from("clients").select("email, name, portal_user_id").eq("id", clientId).single();
  if (!client) return { error: "Client not found." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const { createSupabaseAdminClient } = await import("@/lib/supabase/admin");
  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { error: "SUPABASE_SERVICE_ROLE_KEY is not configured — portal access requires it." };
  }

  if (client.portal_user_id) {
    const { error: pwError } = await admin.auth.admin.updateUserById(client.portal_user_id, { password });
    if (pwError) return { error: pwError.message };
    await supabase.from("profiles").update({ role: "client", is_active: true }).eq("id", client.portal_user_id);
  } else {
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: client.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: client.name },
    });
    if (createError) return { error: createError.message };
    if (!created.user) return { error: "User creation failed." };

    await supabase.from("profiles").upsert({
      id: created.user.id,
      email: client.email,
      full_name: client.name,
      role: "client",
      is_active: true,
    });
    await supabase.from("clients").update({ portal_user_id: created.user.id }).eq("id", clientId);
  }

  await supabase.from("client_activities").insert({
    client_id: clientId, type: "system", subject: "Portal access updated",
    description: `Portal access enabled by ${session.profile.full_name}`, created_by: session.userId,
  });

  revalidatePath(`/clients/${clientId}`);
  return { error: undefined };
}
