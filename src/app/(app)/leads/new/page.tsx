import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { LeadForm } from "@/components/leads/lead-form";

export const metadata = { title: "Add Lead" };

export default async function NewLeadPage() {
  await requirePermission("leads.manage");
  const supabase = await createSupabaseServerClient();
  const [{ data: services }, { data: salespeople }] = await Promise.all([
    supabase.from("services").select("id, name, description, is_active").eq("is_active", true).order("name"),
    supabase.from("profiles").select("id, full_name, role").in("role", ["sales_manager", "sales_rep", "admin", "super_admin"]).eq("is_active", true).order("full_name"),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add Lead" description="Create a new lead and assign it to a salesperson." />
      <Card>
        <CardContent className="pt-5">
          <LeadForm services={services ?? []} salespeople={salespeople ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
