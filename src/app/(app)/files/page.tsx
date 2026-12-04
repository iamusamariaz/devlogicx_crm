import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { UploadFileDialog, FileGrid, type FileRow } from "@/components/files/files-ui";
import { formatBytes, relName } from "@/lib/utils";

export const metadata = { title: "Files" };
export const dynamic = "force-dynamic";

export default async function FilesPage() {
  const session = await requirePermission("files.view");
  const supabase = await createSupabaseServerClient();

  const [{ data: files }, { data: clients }, { data: projects }] = await Promise.all([
    supabase
      .from("files")
      .select("*, clients(company_name), projects(name), uploader:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("clients").select("id, company_name").order("company_name"),
    supabase.from("projects").select("id, name").order("name"),
  ]);

  const rows: FileRow[] = (files ?? []).map((raw) => {
    const f = raw as unknown as {
      id: string; name: string; size_bytes: number | null; mime_type: string | null;
      description: string | null; visibility: string; created_at: string;
      client_id: string | null; project_id: string | null;
      clients?: { company_name: string }[] | { company_name: string } | null;
      projects?: { name: string }[] | { name: string } | null;
      uploader?: { full_name: string }[] | { full_name: string } | null;
    };
    return {
      id: f.id,
      name: f.name,
      size_bytes: f.size_bytes,
      mime_type: f.mime_type,
      description: f.description,
      visibility: f.visibility,
      created_at: f.created_at,
      client_id: f.client_id,
      project_id: f.project_id,
      client_name: relName(f.clients, "company_name"),
      project_name: relName(f.projects, "name"),
      uploader_name: relName(f.uploader, "full_name"),
    };
  });

  const totalSize = rows.reduce((acc, f) => acc + Number(f.size_bytes ?? 0), 0);
  const clientVisible = rows.filter((f) => f.visibility === "client").length;

  return (
    <div>
      <PageHeader
        title="Files & Documents"
        description="Private, access-controlled document storage."
        actions={can(session.profile.role, "files.manage") ? (
          <UploadFileDialog
            clients={(clients ?? []).map((c) => ({ id: c.id, label: c.company_name }))}
            projects={(projects ?? []).map((p) => ({ id: p.id, label: p.name }))}
          />
        ) : undefined}
      />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Total Files</div>
          <div className="mt-1 text-base font-semibold">{rows.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Storage Used</div>
          <div className="mt-1 text-base font-semibold">{formatBytes(totalSize)}</div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
          <div className="text-[11px] text-muted">Client-Visible</div>
          <div className="mt-1 text-base font-semibold">{clientVisible}</div>
        </div>
      </div>

      <FileGrid files={rows} canManage={can(session.profile.role, "files.manage")} />
    </div>
  );
}
