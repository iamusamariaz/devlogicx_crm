import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { ProjectForm } from "@/components/projects/project-form";

export const metadata = { title: "Create Project" };

export default async function NewProjectPage() {
  await requirePermission("projects.manage");
  const supabase = await createSupabaseServerClient();
  const [{ data: clients }, { data: services }, { data: managers }] = await Promise.all([
    supabase.from("clients").select("id, name, company_name").eq("status", "active").order("name"),
    supabase.from("services").select("id, name, description, is_active").eq("is_active", true).order("name"),
    supabase.from("profiles").select("id, full_name").in("role", ["super_admin", "admin", "project_manager"]).eq("is_active", true).order("full_name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create Project" description="Set up a new client project." />
      <Card>
        <CardContent className="pt-5">
          <ProjectForm clients={clients ?? []} services={services ?? []} managers={managers ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
