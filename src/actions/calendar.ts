"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";
import type { ActionResult } from "./auth";

export interface CalendarEventInput {
  title: string;
  type: string;
  description?: string;
  start_at: string;
  end_at?: string;
  all_day?: boolean;
  assigned_to?: string;
  client_id?: string;
  project_id?: string;
  lead_id?: string;
}

function slug(v: string | undefined | null): string | undefined {
  const s = (v ?? "").trim();
  return s === "" ? undefined : s;
}

export async function createCalendarEvent(input: CalendarEventInput): Promise<ActionResult> {
  await assertPermission("calendar.manage");
  if (!input.title?.trim()) return { error: "Title is required." };
  if (!input.start_at) return { error: "Start date/time is required." };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      title: input.title.trim(),
      type: input.type || "other",
      description: input.description?.trim() || null,
      start_at: input.start_at,
      end_at: input.end_at || null,
      all_day: !!input.all_day,
      assigned_to: slug(input.assigned_to) ?? null,
      client_id: slug(input.client_id) ?? null,
      project_id: slug(input.project_id) ?? null,
      lead_id: slug(input.lead_id) ?? null,
      created_by: user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  revalidatePath("/calendar");
  return { success: "Event created." };
}

export async function updateCalendarEvent(id: string, input: Partial<CalendarEventInput>): Promise<ActionResult> {
  await assertPermission("calendar.manage");
  if (!id) return { error: "Event id is required." };

  const supabase = await createSupabaseServerClient();
  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.type !== undefined) patch.type = input.type;
  if (input.description !== undefined) patch.description = input.description?.trim() || null;
  if (input.start_at) patch.start_at = input.start_at;
  if (input.end_at !== undefined) patch.end_at = input.end_at || null;
  if (input.all_day !== undefined) patch.all_day = input.all_day;
  if (input.assigned_to !== undefined) patch.assigned_to = slug(input.assigned_to) ?? null;
  if (input.client_id !== undefined) patch.client_id = slug(input.client_id) ?? null;
  if (input.project_id !== undefined) patch.project_id = slug(input.project_id) ?? null;
  if (input.lead_id !== undefined) patch.lead_id = slug(input.lead_id) ?? null;

  const { error } = await supabase.from("calendar_events").update(patch).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/calendar");
  return { success: "Event updated." };
}

export async function rescheduleCalendarEvent(id: string, startAt: string, endAt?: string): Promise<ActionResult> {
  await assertPermission("calendar.manage");
  if (!id || !startAt) return { error: "Event id and new start time are required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("calendar_events")
    .update({ start_at: startAt, ...(endAt ? { end_at: endAt } : {}) })
    .eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/calendar");
  return { success: "Event rescheduled." };
}

export async function deleteCalendarEvent(id: string): Promise<ActionResult> {
  await assertPermission("calendar.manage");
  if (!id) return { error: "Event id is required." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("calendar_events").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/calendar");
  return { success: "Event deleted." };
}
