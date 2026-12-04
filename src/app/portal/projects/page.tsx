import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { formatDate, titleCase } from "@/lib/utils";

export const metadata = { title: "Portal Projects" };
export const dynamic = "force-dynamic";

export default async function PortalProjectsPage() {
  const { clientId } = await getPortalContext();
  const supabase = await createSupabaseServerClient();
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, status, progress, start_date, deadline, services(name)")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });

  const rows = (projects ?? []) as unknown as Array<{
    id: string; name: string; status: string; progress: number;
    start_date: string | null; deadline: string | null;
    services?: { name: string }[] | { name: string } | null;
  }>;

  return (
    <div>
      <PageHeader title="Projects" description="Track the progress of your work." />
      {rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No projects yet" description="Projects will appear here once work begins." />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((p) => {
            const svc = Array.isArray(p.services) ? p.services[0]?.name : p.services?.name;
            return (
              <Card key={p.id}>
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link href={`/portal/projects/${p.id}`} className="text-sm font-semibold hover:text-primary">{p.name}</Link>
                      <div className="mt-0.5 text-[11px] text-muted">{svc ? titleCase(svc.replace(/_/g, " ")) : ""}</div>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${p.progress ?? 0}%` }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-muted">
                    <span>{p.progress ?? 0}% complete</span>
                    <span>
                      {p.start_date ? `Started ${formatDate(p.start_date)}` : ""}
                      {p.deadline ? ` · Due ${formatDate(p.deadline)}` : ""}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
