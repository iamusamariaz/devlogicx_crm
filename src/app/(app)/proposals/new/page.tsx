import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { ProposalForm } from "@/components/proposals/proposal-form";

export const metadata = { title: "Create Proposal" };

export default async function NewProposalPage({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string }>;
}) {
  await requirePermission("proposals.manage");
  const { lead } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const [{ data: clients }, { data: leads }] = await Promise.all([
    supabase.from("clients").select("id, name, company_name").order("name"),
    supabase.from("leads").select("id, contact_person, company_name").neq("status", "lost").order("created_at", { ascending: false }).limit(100),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create Proposal" description="Build a professional proposal for a client or lead." />
      <Card>
        <CardContent className="pt-5">
          <ProposalForm clients={clients ?? []} leads={leads ?? []} defaultLeadId={lead} />
        </CardContent>
      </Card>
    </div>
  );
}
