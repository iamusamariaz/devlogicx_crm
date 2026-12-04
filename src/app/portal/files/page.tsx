import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { FileGrid, type FileRow } from "@/components/files/files-ui";

export const metadata = { title: "Portal Files" };
export const dynamic = "force-dynamic";

export default async function PortalFilesPage() {
  const { clientId } = await getPortalContext();
  const supabase = await createSupabaseServerClient();
  const { data: files } = await supabase
    .from("files")
    .select("id, name, size_bytes, mime_type, description, visibility, created_at, client_id, project_id, projects(name)")
    .eq("client_id", clientId)
    .eq("visibility", "client")
    .order("created_at", { ascending: false });

  const rows: FileRow[] = ((files ?? []) as unknown as Array<Record<string, unknown>>).map((f) => ({
    id: String(f.id),
    name: String(f.name),
    size_bytes: (f.size_bytes as number | null) ?? null,
    mime_type: (f.mime_type as string | null) ?? null,
    description: (f.description as string | null) ?? null,
    visibility: String(f.visibility),
    created_at: String(f.created_at),
    client_id: (f.client_id as string | null) ?? null,
    project_id: (f.project_id as string | null) ?? null,
    client_name: "",
    project_name: (Array.isArray(f.projects) ? (f.projects as { name: string }[])[0]?.name : (f.projects as { name: string } | null)?.name) ?? null,
    uploader_name: null,
  }));

  return (
    <div>
      <PageHeader title="Files" description="Documents shared with you by the Devlogicx team." />
      <Card>
        <CardContent className="pt-5">
          <FileGrid files={rows} canManage={false} />
        </CardContent>
      </Card>
    </div>
  );
}
