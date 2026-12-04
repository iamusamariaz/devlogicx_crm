import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import type { CompanySettings } from "@/lib/types";

export const metadata = { title: "Create Invoice" };

export default async function NewInvoicePage() {
  await requirePermission("invoices.manage");
  const supabase = await createSupabaseServerClient();
  const [{ data: clients }, { data: projects }, { data: settings }] = await Promise.all([
    supabase.from("clients").select("id, name, company_name").eq("status", "active").order("name"),
    supabase.from("projects").select("id, name, client_id").order("name"),
    supabase.from("company_settings").select("*").eq("id", 1).single(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Create Invoice" description="Invoices start as drafts — mark them sent when ready." />
      <Card>
        <CardContent className="pt-5">
          <InvoiceForm
            clients={clients ?? []}
            projects={projects ?? []}
            settings={settings as unknown as CompanySettings}
          />
        </CardContent>
      </Card>
    </div>
  );
}
