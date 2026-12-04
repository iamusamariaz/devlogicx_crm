"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";
import type { ActionResult } from "./auth";

export async function updateCompanySettings(formData: FormData): Promise<ActionResult> {
  await assertPermission("settings.manage");

  const supabase = await createSupabaseServerClient();
  const supported = String(formData.get("supported_currencies") ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const { error } = await supabase
    .from("company_settings")
    .update({
      company_name: String(formData.get("company_name") ?? "").trim() || undefined,
      primary_color: String(formData.get("primary_color") ?? "") || undefined,
      default_currency: String(formData.get("default_currency") ?? "").toUpperCase() || undefined,
      supported_currencies: supported.length ? supported : undefined,
      tax_rate: Number(formData.get("tax_rate") ?? 0),
      tax_label: String(formData.get("tax_label") ?? "").trim() || undefined,
      invoice_prefix: String(formData.get("invoice_prefix") ?? "").trim() || undefined,
      proposal_prefix: String(formData.get("proposal_prefix") ?? "").trim() || undefined,
      email_from_name: String(formData.get("email_from_name") ?? "").trim() || null,
      email_from_address: String(formData.get("email_from_address") ?? "").trim() || null,
    })
    .eq("id", 1);
  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: "Company settings saved." };
}

export async function createService(formData: FormData): Promise<ActionResult> {
  await assertPermission("settings.manage");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Service name is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("services").insert({ name });
  if (error) return { error: error.message === 'duplicate key value violates unique constraint "services_name_key"'
    ? "A service with that name already exists." : error.message };

  revalidatePath("/settings");
  return { success: "Service added." };
}

export async function toggleService(formData: FormData): Promise<ActionResult> {
  await assertPermission("settings.manage");
  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "true") === "true";
  if (!id) return { error: "Service id is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("services").update({ is_active: active }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: active ? "Service activated." : "Service deactivated." };
}

export async function createDepartment(formData: FormData): Promise<ActionResult> {
  await assertPermission("settings.manage");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Department name is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("departments").insert({ name });
  if (error) return { error: error.message === 'duplicate key value violates unique constraint "departments_name_key"'
    ? "A department with that name already exists." : error.message };

  revalidatePath("/settings");
  return { success: "Department added." };
}

export async function toggleAutomationRule(formData: FormData): Promise<ActionResult> {
  await assertPermission("settings.manage");
  const id = String(formData.get("id") ?? "");
  const enabled = String(formData.get("enabled") ?? "true") === "true";
  if (!id) return { error: "Rule id is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("automation_rules").update({ is_enabled: enabled }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { success: enabled ? "Automation enabled." : "Automation disabled." };
}
