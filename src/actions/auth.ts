"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertPermission } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

export interface ActionResult {
  error?: string;
  success?: string;
}

/** Ensures a profile row exists for the signed-in auth user (defaults to client role). */
async function ensureProfile(userId: string, email: string, fullName?: string | null) {
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase.from("profiles").select("id").eq("id", userId).maybeSingle();
  if (existing) return existing;
  const { data, error } = await supabase
    .from("profiles")
    .insert({ id: userId, email, full_name: fullName ?? email.split("@")[0], role: "client" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function signIn(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email and password are required." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };

  try {
    await ensureProfile(data.user.id, email, data.user.user_metadata?.full_name);
  } catch {
    return { error: "Signed in but profile setup failed. Contact an administrator." };
  }
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "Email is required." };

  const supabase = await createSupabaseServerClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });
  if (error) return { error: error.message };
  return { success: "If an account exists for that email, a reset link has been sent." };
}

export async function updatePassword(formData: FormData): Promise<ActionResult> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirm) return { error: "Passwords do not match." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/login?reset=success");
}

export async function changePassword(formData: FormData): Promise<ActionResult> {
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "New password must be at least 8 characters." };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Not signed in." };

  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email, password: current,
  });
  if (verifyError) return { error: "Current password is incorrect." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { success: "Password updated." };
}

export async function inviteTeamMember(formData: FormData): Promise<ActionResult> {
  await assertPermission("team.manage");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "developer") as UserRole;
  const jobTitle = String(formData.get("job_title") ?? "").trim();
  if (!email) return { error: "Email is required." };

  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return { error: "SUPABASE_SERVICE_ROLE_KEY is not configured — user invites require it." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/`,
  });
  if (error) return { error: error.message };

  const userId = data.user?.id;
  if (userId) {
    const supabase = await createSupabaseServerClient();
    const { error: profileError } = await supabase.from("profiles").upsert({
      id: userId,
      email,
      full_name: fullName || email.split("@")[0],
      role,
      job_title: jobTitle || null,
      is_active: true,
    });
    if (profileError) return { error: `User invited but profile creation failed: ${profileError.message}` };
  }

  revalidatePath("/team");
  return { success: `Invitation sent to ${email}.` };
}

export async function updateTeamMember(formData: FormData): Promise<ActionResult> {
  await assertPermission("team.manage");

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Member id is required." };

  const fullName = String(formData.get("full_name") ?? "").trim();
  const role = String(formData.get("role") ?? "") as UserRole;
  const jobTitle = String(formData.get("job_title") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const departmentId = String(formData.get("department_id") ?? "");
  const employmentStatus = String(formData.get("employment_status") ?? "active");
  const skills = String(formData.get("skills") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user?.id === id && role && role !== "super_admin") {
    const { data: self } = await supabase.from("profiles").select("role").eq("id", id).single();
    if (self?.role === "super_admin") return { error: "You cannot change your own Super Admin role." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName || undefined,
      role: role || undefined,
      job_title: jobTitle || null,
      phone: phone || null,
      department_id: departmentId || null,
      employment_status: employmentStatus,
      skills: skills.length ? skills : [],
    })
    .eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/team");
  return { success: "Team member updated." };
}

export async function setTeamMemberActive(formData: FormData): Promise<ActionResult> {
  await assertPermission("team.manage");

  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) return { error: "Member id is required." };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user?.id === id) return { error: "You cannot deactivate your own account." };

  const { error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/team");
  return { success: active ? "Member reactivated." : "Member deactivated." };
}

export async function updateProfile(formData: FormData): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const jobTitle = String(formData.get("job_title") ?? "").trim();

  const { error } = await supabase.from("profiles").update({
    full_name: fullName || undefined,
    phone: phone || null,
    job_title: jobTitle || null,
  }).eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: "Profile updated." };
}
