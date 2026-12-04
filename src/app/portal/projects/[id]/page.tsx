import { notFound } from "next/navigation";
import Link from "next/link";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { formatMoney, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PortalProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { clientId } = await getPortalContext();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: project }, { data: milestones }, { data: files }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).eq("client_id", clientId).maybeSingle(),
    supabase.from("project_milestones").select("*").eq("project_id", id).order("due_date"),
    supabase.from("files").select("id, name, size_bytes, created_at").eq("project_id", id).eq("client_id", clientId).eq("visibility", "client").order("created_at", { ascending: false }),
  ]);

  if (!project) notFound();

  const p = project as unknown as {
    id: string; name: string; description: string | null; status: string; progress: number;
    start_date: string | null; deadline: string | null; completed_at: string | null;
    final_price: number; currency: string;
  };

  return (
    <div>
      <Link href="/portal/projects" className="text-xs text-muted hover:text-foreground">← All projects</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">{p.name}</h1>
        <StatusBadge status={p.status} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle className="text-sm">Overview</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="whitespace-pre-wrap">{p.description ?? "No description provided."}</p>
              <div>
                <div className="mb-1 flex justify-between text-[11px] text-muted"><span>Progress</span><span>{p.progress ?? 0}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${p.progress ?? 0}%` }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted">Start date</span><div>{p.start_date ? formatDate(p.start_date) : "—"}</div></div>
                <div><span className="text-muted">Deadline</span><div>{p.deadline ? formatDate(p.deadline) : "—"}</div></div>
                <div><span className="text-muted">Completed</span><div>{p.completed_at ? formatDate(p.completed_at) : "In progress"}</div></div>
                <div><span className="text-muted">Contract value</span><div>{formatMoney(Number(p.final_price), p.currency)}</div></div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Project Files</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {(files ?? []).length === 0 ? <p className="text-xs text-muted">No files shared for this project yet.</p> : (files ?? []).map((f) => {
                const file = f as { id: string; name: string; created_at: string };
                return (
                  <div key={file.id} className="flex items-center justify-between rounded-lg border border-border p-2.5 text-xs">
                    <span className="font-medium">{file.name}</span>
                    <a href={`/api/files/${file.id}/download`} target="_blank" rel="noreferrer" className="text-primary hover:underline">Download</a>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-sm">Milestones</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(milestones ?? []).length === 0 ? <p className="text-xs text-muted">No milestones defined.</p> : (milestones ?? []).map((m) => {
              const ms = m as { id: string; title: string; due_date: string | null; is_completed: boolean };
              return (
                <div key={ms.id} className="flex items-start gap-2 rounded-lg border border-border p-2.5 text-xs">
                  <span className={`mt-0.5 h-3 w-3 shrink-0 rounded-full ${ms.is_completed ? "bg-green-500" : "bg-slate-300 dark:bg-slate-600"}`} />
                  <div>
                    <div className={ms.is_completed ? "line-through opacity-60" : "font-medium"}>{ms.title}</div>
                    <div className="text-[11px] text-muted">{ms.due_date ? formatDate(ms.due_date) : "No date"}</div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
