"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";

export interface ProjectInput {
  name: string;
  client_id: string;
  description?: string;
  service_id?: string;
  project_manager_id?: string;
  start_date?: string;
  deadline?: string;
  estimated_budget?: string;
  final_price?: string;
  currency?: string;
  status?: string;
  priority?: string;
  progress?: string;
  notes?: string;
}

async function notifyUser(userId: string | null | undefined, title: string, body: string, link: string) {
  if (!userId) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("notifications").insert({ user_id: userId, title, body, link, type: "project" });
}

export async function createProject(input: ProjectInput): Promise<{ error?: string; id?: string }> {
  const session = await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("projects")
    .insert({
      name: input.name,
      client_id: input.client_id,
      description: input.description || null,
      service_id: input.service_id || null,
      project_manager_id: input.project_manager_id || null,
      start_date: input.start_date || null,
      deadline: input.deadline || null,
      estimated_budget: input.estimated_budget ? Number(input.estimated_budget) : null,
      final_price: input.final_price ? Number(input.final_price) : 0,
      currency: input.currency || "USD",
      status: (input.status as "not_started") || "not_started",
      priority: (input.priority as "medium") || "medium",
      progress: input.progress ? Number(input.progress) : 0,
      notes: input.notes || null,
      created_by: session.userId,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  if (input.project_manager_id) {
    await notifyUser(input.project_manager_id, "You were assigned as Project Manager", input.name, `/projects/${data.id}`);
  }
  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "created", entity_type: "project", entity_id: data.id,
    metadata: { name: input.name },
  });

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  return { id: data.id };
}

export async function updateProject(id: string, input: ProjectInput): Promise<{ error?: string }> {
  await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase.from("projects").select("project_manager_id").eq("id", id).single();

  const { error } = await supabase
    .from("projects")
    .update({
      name: input.name,
      client_id: input.client_id,
      description: input.description || null,
      service_id: input.service_id || null,
      project_manager_id: input.project_manager_id || null,
      start_date: input.start_date || null,
      deadline: input.deadline || null,
      estimated_budget: input.estimated_budget ? Number(input.estimated_budget) : null,
      final_price: input.final_price ? Number(input.final_price) : 0,
      currency: input.currency || "USD",
      status: (input.status as "not_started") || "not_started",
      priority: (input.priority as "medium") || "medium",
      progress: input.progress ? Number(input.progress) : 0,
      notes: input.notes || null,
      completed_at: input.status === "completed" ? new Date().toISOString().slice(0, 10) : null,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  if (input.project_manager_id && input.project_manager_id !== existing?.project_manager_id) {
    await notifyUser(input.project_manager_id, "You were assigned as Project Manager", input.name, `/projects/${id}`);
  }

  revalidatePath(`/projects/${id}`);
  revalidatePath("/projects");
  return {};
}

export async function updateProjectStatus(id: string, status: string): Promise<{ error?: string }> {
  const session = await assertPermission("projects.view");
  const supabase = await createSupabaseServerClient();
  const { data: project } = await supabase.from("projects").select("status, project_manager_id, name, client_id").eq("id", id).single();
  if (!project) return { error: "Project not found." };

  const allowed =
    ["super_admin", "admin", "project_manager", "sales_manager"].includes(session.profile.role) ||
    project.project_manager_id === session.userId;
  if (!allowed) return { error: "Only managers can change project status." };

  const { error } = await supabase
    .from("projects")
    .update({
      status: status as "in_progress",
      completed_at: status === "completed" ? new Date().toISOString().slice(0, 10) : null,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  if (status === "completed") {
    const { data: admins } = await supabase.from("profiles").select("id").in("role", ["super_admin", "admin"]).eq("is_active", true);
    for (const a of admins ?? []) {
      await notifyUser(a.id, "Project completed", project.name, `/projects/${id}`);
    }
    await supabase.from("client_activities").insert({
      client_id: project.client_id, type: "system", subject: "Project completed",
      description: `${project.name} has been completed`, created_by: session.userId,
    });
  }

  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  return {};
}

export async function deleteProject(id: string): Promise<{ error?: string }> {
  await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/projects");
  return {};
}

export async function addProjectMember(projectId: string, userId: string, roleOnProject: string): Promise<{ error?: string }> {
  await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("project_members").upsert({
    project_id: projectId, user_id: userId, role_on_project: roleOnProject || null,
  });
  if (error) return { error: error.message };
  await notifyUser(userId, "Added to project", "You were added to a project team", `/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}`);
  return {};
}

export async function removeProjectMember(projectId: string, userId: string): Promise<{ error?: string }> {
  await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("project_members").delete().eq("project_id", projectId).eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath(`/projects/${projectId}`);
  return {};
}

export async function addMilestone(projectId: string, title: string, dueDate: string): Promise<{ error?: string }> {
  await assertPermission("projects.view");
  const supabase = await createSupabaseServerClient();
  const { data: last } = await supabase.from("project_milestones").select("position").eq("project_id", projectId).order("position", { ascending: false }).limit(1);
  const { error } = await supabase.from("project_milestones").insert({
    project_id: projectId, title, due_date: dueDate || null, position: (last?.[0]?.position ?? 0) + 1,
  });
  if (error) return { error: error.message };
  revalidatePath(`/projects/${projectId}`);
  return {};
}

export async function toggleMilestone(milestoneId: string, done: boolean): Promise<{ error?: string }> {
  await assertPermission("projects.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("project_milestones")
    .update({ completed_at: done ? new Date().toISOString().slice(0, 10) : null })
    .eq("id", milestoneId);
  if (error) return { error: error.message };
  const { data: ms } = await supabase.from("project_milestones").select("project_id").eq("id", milestoneId).single();
  if (ms) revalidatePath(`/projects/${(ms as { project_id: string }).project_id}`);
  return {};
}

export async function deleteMilestone(milestoneId: string, projectId: string): Promise<{ error?: string }> {
  await assertPermission("projects.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("project_milestones").delete().eq("id", milestoneId);
  if (error) return { error: error.message };
  revalidatePath(`/projects/${projectId}`);
  return {};
}

export async function addProjectComment(projectId: string, body: string): Promise<{ error?: string }> {
  const session = await assertPermission("projects.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("project_comments").insert({ project_id: projectId, body, author_id: session.userId });
  if (error) return { error: error.message };
  revalidatePath(`/projects/${projectId}`);
  return {};
}
