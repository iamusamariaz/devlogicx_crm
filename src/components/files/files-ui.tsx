"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, File as FileIcon, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createFileRecord, deleteFile } from "@/actions/files";
import { formatDate, formatBytes, titleCase } from "@/lib/utils";

export interface FileRow {
  id: string;
  name: string;
  size_bytes: number | null;
  mime_type: string | null;
  description: string | null;
  visibility: string;
  created_at: string;
  client_id: string | null;
  project_id: string | null;
  client_name: string | null;
  project_name: string | null;
  uploader_name: string | null;
}

export function UploadFileDialog({
  clients,
  projects,
}: {
  clients: { id: string; label: string }[];
  projects: { id: string; label: string }[];
}) {
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const { toast } = useToast();
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!file) { setError("Choose a file to upload."); return; }
    setUploading(true);

    const fd = new FormData(e.currentTarget);
    const visibility = String(fd.get("visibility") ?? "internal");
    const clientId = String(fd.get("client_id") ?? "");
    const projectId = String(fd.get("project_id") ?? "");

    const supabase = createSupabaseBrowserClient();
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "bin";
    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `staff/${crypto.randomUUID()}/${safeName}`;
    const pathForVisibility = visibility === "client" && clientId
      ? `clients/${clientId}/${crypto.randomUUID()}/${safeName}`
      : path;

    const { error: uploadError } = await supabase.storage
      .from("crm-files")
      .upload(pathForVisibility, file, { upsert: false });
    if (uploadError) {
      setUploading(false);
      setError(`Upload failed: ${uploadError.message}`);
      return;
    }

    const result = await createFileRecord({
      name: safeName,
      storage_path: pathForVisibility,
      size_bytes: file.size,
      mime_type: file.type || "application/octet-stream",
      description: String(fd.get("description") ?? ""),
      visibility,
      client_id: clientId,
      project_id: projectId,
    });
    setUploading(false);
    if (result?.error) { setError(result.error); return; }
    toast("success", "File uploaded.");
    setOpen(false);
    setFile(null);
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Upload File</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Upload File" description="Stored privately. Client-visible files are scoped to the selected client folder.">
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">{error}</div>}
          <div>
            <Label htmlFor="fu-file">File * (max 50 MB)</Label>
            <input
              id="fu-file"
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:text-white"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fu-client">Client</Label>
              <Select id="fu-client" name="client_id" defaultValue="">
                <option value="">— None —</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="fu-project">Project</Label>
              <Select id="fu-project" name="project_id" defaultValue="">
                <option value="">— None —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="fu-visibility">Visibility</Label>
              <Select id="fu-visibility" name="visibility" defaultValue="internal">
                <option value="internal">Internal (staff only)</option>
                <option value="client">Client-visible (via portal)</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="fu-desc">Description</Label>
              <Textarea id="fu-desc" name="description" rows={2} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={uploading}>{uploading ? "Uploading..." : "Upload"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function DeleteFileButton({ id }: { id: string }) {
  const [loading, setLoading] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  async function onClick() {
    if (!window.confirm("Delete this file permanently?")) return;
    setLoading(true);
    const result = await deleteFile(id);
    setLoading(false);
    if (result?.error) { toast("error", result.error); return; }
    toast("success", "File deleted.");
    router.refresh();
  }

  return (
    <Button variant="ghost" className="!p-1.5 text-muted hover:text-red-600" disabled={loading} onClick={onClick} aria-label="Delete file">
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  );
}

export function FileGrid({ files, canManage }: { files: FileRow[]; canManage: boolean }) {
  const [query, setQuery] = React.useState("");
  const filtered = files.filter((f) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      f.name.toLowerCase().includes(q) ||
      (f.description ?? "").toLowerCase().includes(q) ||
      (f.client_name ?? "").toLowerCase().includes(q) ||
      (f.project_name ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <Input
        placeholder="Search files by name, client, project..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-4 max-w-sm"
      />
      {filtered.length === 0 ? (
        <p className="py-12 text-center text-xs text-muted">{files.length === 0 ? "No files uploaded yet." : "No files match your search."}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((f) => {
            const isImage = (f.mime_type ?? "").startsWith("image/");
            return (
              <div key={f.id} className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-slate-100 p-2 text-muted dark:bg-slate-800">
                    {isImage ? <ImageIcon className="h-5 w-5" /> : <FileIcon className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium" title={f.name}>{f.name}</div>
                    <div className="text-[11px] text-muted">
                      {formatBytes(f.size_bytes)} · {formatDate(f.created_at)}
                    </div>
                  </div>
                  <Badge color={f.visibility === "client" ? "info" : "gray"}>{titleCase(f.visibility)}</Badge>
                </div>
                {f.description && <p className="mt-2 line-clamp-2 text-[11px] text-muted">{f.description}</p>}
                <div className="mt-2 text-[11px] text-muted">
                  {f.client_name ? `Client: ${f.client_name}` : ""}{f.project_name ? `${f.client_name ? " · " : ""}Project: ${f.project_name}` : ""}
                  {!f.client_name && !f.project_name ? "Unlinked" : ""}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
                  <span className="text-[11px] text-muted">{f.uploader_name ? `by ${f.uploader_name}` : ""}</span>
                  <div className="flex items-center gap-1">
                    <a href={`/api/files/${f.id}/download`} target="_blank" rel="noreferrer">
                      <Button variant="ghost" className="!p-1.5 text-muted hover:text-primary" aria-label="Download file">
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                    {canManage && <DeleteFileButton id={f.id} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
