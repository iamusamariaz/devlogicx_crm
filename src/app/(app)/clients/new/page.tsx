import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { ClientForm } from "@/components/clients/client-form";

export const metadata = { title: "Add Client" };

export default async function NewClientPage() {
  await requirePermission("clients.manage");
  const supabase = await createSupabaseServerClient();
  const { data: managers } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("role", ["super_admin", "admin", "sales_manager", "project_manager"])
    .eq("is_active", true)
    .order("full_name");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add Client" description="Create a new client record." />
      <Card>
        <CardContent className="pt-5">
          <ClientForm managers={managers ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
