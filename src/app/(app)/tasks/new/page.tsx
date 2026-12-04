import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { TaskForm } from "@/components/tasks/task-form";

export const metadata = { title: "Create Task" };

export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  await requirePermission("tasks.view");
  const { project } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const [{ data: projects }, { data: staff }] = await Promise.all([
    supabase.from("projects").select("id, name").order("name"),
    supabase.from("profiles").select("id, full_name").neq("role", "client").eq("is_active", true).order("full_name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create Task" description="Assign work to a team member." />
      <Card>
        <CardContent className="pt-5">
          <TaskForm projects={projects ?? []} staff={staff ?? []} defaultProjectId={project} />
        </CardContent>
      </Card>
    </div>
  );
}
