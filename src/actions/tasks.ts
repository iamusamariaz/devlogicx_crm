"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";

export interface TaskInput {
  title: string;
  description?: string;
  project_id?: string;
  parent_task_id?: string;
  assigned_to?: string;
  priority?: string;
  status?: string;
  start_date?: string;
  due_date?: string;
  estimated_hours?: string;
  recurrence?: string;
}

async function notifyUser(userId: string | null | undefined, title: string, body: string, link: string) {
  if (!userId) return;
  const supabase = await createSupabaseServerClient();
  await supabase.from("notifications").insert({ user_id: userId, title, body, link, type: "task" });
}

export async function createTask(input: TaskInput): Promise<{ error?: string; id?: string }> {
  const session = await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      title: input.title,
      description: input.description || null,
      project_id: input.project_id || null,
      parent_task_id: input.parent_task_id || null,
      assigned_to: input.assigned_to || null,
      created_by: session.userId,
      priority: (input.priority as "medium") || "medium",
      status: (input.status as "todo") || "todo",
      start_date: input.start_date || null,
      due_date: input.due_date || null,
      estimated_hours: input.estimated_hours ? Number(input.estimated_hours) : null,
      recurrence: input.recurrence || null,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  if (input.assigned_to && input.assigned_to !== session.userId) {
    await notifyUser(input.assigned_to, "New task assigned to you", input.title, `/tasks/${data.id}`);
  }
  await supabase.from("activity_logs").insert({
    user_id: session.userId, action: "created", entity_type: "task", entity_id: data.id,
    metadata: { title: input.title },
  });

  revalidatePath("/tasks");
  if (input.project_id) revalidatePath(`/projects/${input.project_id}`);
  return { id: data.id };
}

export async function updateTask(id: string, input: TaskInput): Promise<{ error?: string }> {
  const session = await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase.from("tasks").select("assigned_to, project_id, status").eq("id", id).single();

  const { error } = await supabase
    .from("tasks")
    .update({
      title: input.title,
      description: input.description || null,
      project_id: input.project_id || null,
      assigned_to: input.assigned_to || null,
      priority: (input.priority as "medium") || "medium",
      status: (input.status as "todo") || "todo",
      start_date: input.start_date || null,
      due_date: input.due_date || null,
      estimated_hours: input.estimated_hours ? Number(input.estimated_hours) : null,
      recurrence: input.recurrence || null,
    })
    .eq("id", id);
  if (error) return { error: error.message };

  if (input.assigned_to && input.assigned_to !== existing?.assigned_to) {
    await notifyUser(input.assigned_to, "Task assigned to you", input.title, `/tasks/${id}`);
  }

  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
  if (existing?.project_id) revalidatePath(`/projects/${existing.project_id}`);
  return {};
}

export async function updateTaskStatus(id: string, status: string): Promise<{ error?: string }> {
  const session = await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  const { data: task } = await supabase.from("tasks").select("status, title, project_id, assigned_to").eq("id", id).single();
  if (!task) return { error: "Task not found." };

  const isManager = ["super_admin", "admin", "project_manager"].includes(session.profile.role);
  const isAssignee = task.assigned_to === session.userId;
  if (!isManager && !isAssignee) return { error: "You can only update your own tasks unless you are a manager." };

  const { error } = await supabase.from("tasks").update({ status: status as "todo" }).eq("id", id);
  if (error) return { error: error.message };

  if (status === "completed" && task.assigned_to && task.assigned_to !== session.userId) {
    await notifyUser(task.assigned_to, "Task completed", task.title, `/tasks/${id}`);
  }

  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
  if (task.project_id) revalidatePath(`/projects/${task.project_id}`);
  return {};
}

export async function deleteTask(id: string): Promise<{ error?: string }> {
  await assertPermission("tasks.manage");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/tasks");
  return {};
}

export async function addChecklistItem(taskId: string, label: string): Promise<{ error?: string }> {
  await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  const { data: last } = await supabase.from("task_checklist_items").select("position").eq("task_id", taskId).order("position", { ascending: false }).limit(1);
  const { error } = await supabase.from("task_checklist_items").insert({
    task_id: taskId, label, position: (last?.[0]?.position ?? 0) + 1,
  });
  if (error) return { error: error.message };
  revalidatePath(`/tasks/${taskId}`);
  return {};
}

export async function toggleChecklistItem(taskId: string, itemId: string, done: boolean): Promise<{ error?: string }> {
  await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("task_checklist_items").update({ done }).eq("id", itemId);
  if (error) return { error: error.message };
  revalidatePath(`/tasks/${taskId}`);
  return {};
}

export async function deleteChecklistItem(taskId: string, itemId: string): Promise<{ error?: string }> {
  await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("task_checklist_items").delete().eq("id", itemId);
  if (error) return { error: error.message };
  revalidatePath(`/tasks/${taskId}`);
  return {};
}

export async function addTaskComment(taskId: string, body: string): Promise<{ error?: string }> {
  const session = await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("task_comments").insert({ task_id: taskId, body, created_by: session.userId });
  if (error) return { error: error.message };
  revalidatePath(`/tasks/${taskId}`);
  return {};
}

export async function logTime(taskId: string, minutes: number, note: string): Promise<{ error?: string }> {
  const session = await assertPermission("tasks.view");
  const supabase = await createSupabaseServerClient();
  if (!Number.isFinite(minutes) || minutes <= 0) return { error: "Minutes must be a positive number." };

  const { error } = await supabase.from("time_entries").insert({
    task_id: taskId, user_id: session.userId, minutes, note: note || null, ended_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };

  const { data: task } = await supabase.from("tasks").select("actual_hours").eq("id", taskId).single();
  await supabase
    .from("tasks")
    .update({ actual_hours: Number((task as { actual_hours: number | null } | null)?.actual_hours ?? 0) + minutes / 60 })
    .eq("id", taskId);

  revalidatePath(`/tasks/${taskId}`);
  return {};
}
