"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { assertPermission } from "@/lib/auth";
import type { ActionResult } from "./auth";

export interface FileRecordInput {
  name: string;
  storage_path: string;
  size_bytes?: number;
  mime_type?: string;
  description?: string;
  visibility: string;
  client_id?: string;
  project_id?: string;
}

export async function createFileRecord(input: FileRecordInput): Promise<ActionResult & { id?: string }> {
  await assertPermission("files.manage");
  if (!input.name?.trim()) return { error: "File name is required." };
  if (!input.storage_path) return { error: "Storage path is required." };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("files")
    .insert({
      name: input.name.trim(),
      storage_path: input.storage_path,
      size_bytes: input.size_bytes ?? null,
      mime_type: input.mime_type ?? null,
      description: input.description?.trim() || null,
      visibility: input.visibility === "client" ? "client" : "internal",
      client_id: input.client_id || null,
      project_id: input.project_id || null,
      uploaded_by: user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  revalidatePath("/files");
  return { success: "File uploaded.", id: data.id };
}

export async function deleteFile(id: string): Promise<ActionResult> {
  await assertPermission("files.manage");
  if (!id) return { error: "File id is required." };

  const supabase = await createSupabaseServerClient();
  const { data: file } = await supabase.from("files").select("storage_path").eq("id", id).maybeSingle();
  if (!file) return { error: "File not found." };

  const { error: storageError } = await supabase.storage.from("crm-files").remove([file.storage_path]);
  if (storageError) return { error: `Storage delete failed: ${storageError.message}` };

  const { error } = await supabase.from("files").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/files");
  return { success: "File deleted." };
}
