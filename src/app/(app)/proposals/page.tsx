import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { PROPOSAL_STATUSES } from "@/lib/types";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Proposals" };
export const dynamic = "force-dynamic";

export default async function ProposalsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await requirePermission("proposals.view");
  const { status } = await searchParams;
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("proposals")
    .select("id, proposal_number, title, status, valid_until, created_at, clients(name), leads(contact_person, company_name), proposal_items(quantity, unit_price)")
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);

  const { data: proposals } = await query;

  return (
    <div>
      <PageHeader
        title="Proposals"
        description={`${(proposals ?? []).length} proposal${(proposals ?? []).length === 1 ? "" : "s"}`}
        actions={can(session.profile.role, "proposals.manage") ? (
          <Link href="/proposals/new"><Button><Plus className="h-4 w-4" /> Create Proposal</Button></Link>
        ) : undefined}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/proposals" className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${!status ? "bg-primary text-white" : "border border-border bg-surface text-muted hover:text-foreground"}`}>All</Link>
        {PROPOSAL_STATUSES.map((s) => (
          <Link key={s} href={`/proposals?status=${s}`} className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${status === s ? "bg-primary text-white" : "border border-border bg-surface text-muted hover:text-foreground"}`}>
            {titleCase(s)}
          </Link>
        ))}
      </div>

      {(proposals ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState title="No proposals" description="Create professional proposals for leads and clients." />
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface shadow-sm">
          <Table>
            <THead>
              <TR><TH>Number</TH><TH>Title</TH><TH>For</TH><TH>Value</TH><TH>Valid Until</TH><TH>Status</TH><TH>Created</TH></TR>
            </THead>
            <TBody>
              {(proposals ?? []).map((p) => {
                const pr = p as unknown as {
                  id: string; proposal_number: string; title: string; status: string; valid_until: string | null; created_at: string;
                  clients: { name: string } | { name: string }[] | null;
                  leads: { contact_person: string; company_name: string | null } | { contact_person: string; company_name: string | null }[] | null;
                  proposal_items: { quantity: number; unit_price: number }[];
                };
                const value = (pr.proposal_items ?? []).reduce((acc, it) => acc + it.quantity * it.unit_price, 0);
                const clientName = Array.isArray(pr.clients) ? pr.clients[0]?.name : pr.clients?.name;
                const lead = Array.isArray(pr.leads) ? pr.leads[0] : pr.leads;
                return (
                  <TR key={pr.id}>
                    <TD><Link href={`/proposals/${pr.id}`} className="font-medium text-primary hover:underline">{pr.proposal_number}</Link></TD>
                    <TD className="text-xs font-medium">{pr.title}</TD>
                    <TD className="text-xs">{clientName ?? (lead ? `${lead.contact_person}${lead.company_name ? ` — ${lead.company_name}` : ""}` : "—")}</TD>
                    <TD className="text-xs font-medium">{formatMoney(value)}</TD>
                    <TD className="text-xs">{formatDate(pr.valid_until)}</TD>
                    <TD><StatusBadge status={pr.status} /></TD>
                    <TD className="text-xs text-muted">{formatDate(pr.created_at)}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
