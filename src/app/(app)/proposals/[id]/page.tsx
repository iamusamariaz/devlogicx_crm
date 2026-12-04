import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ProposalDetailActions } from "@/components/proposals/proposal-detail-client";
import { formatDate, formatMoney, relName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProposalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("proposals.view");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: proposal }, { data: settings }] = await Promise.all([
    supabase.from("proposals").select("*, clients(name), leads(contact_person, company_name)").eq("id", id).maybeSingle(),
    supabase.from("company_settings").select("*").eq("id", 1).single(),
  ]);
  if (!proposal) notFound();

  const p = proposal as unknown as {
    id: string; proposal_number: string; title: string; status: string; client_id: string | null; lead_id: string | null;
    services: string | null; scope_of_work: string | null; deliverables: string | null; timeline_text: string | null;
    payment_terms: string | null; valid_until: string | null; terms: string | null; created_at: string;
    clients: { name: string } | { name: string }[] | null;
    leads: { contact_person: string; company_name: string | null } | { contact_person: string; company_name: string | null }[] | null;
  };
  const items = (await supabase.from("proposal_items").select("*").eq("proposal_id", id).order("position")).data ?? [];
  const total = (items as { quantity: number; unit_price: number }[]).reduce((acc, it) => acc + it.quantity * it.unit_price, 0);
  const settingsData = settings as unknown as { company_name: string };
  const clientName = relName(p.clients, "name");
  const lead = Array.isArray(p.leads) ? p.leads[0] : p.leads;

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/proposals" className="mb-4 inline-flex items-center gap-1 text-xs text-muted hover:text-foreground print:hidden">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to proposals
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{p.title}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            <StatusBadge status={p.status} />
            <span>{p.proposal_number}</span>
            <span>· Created {formatDate(p.created_at)}</span>
            {p.valid_until && <span>· Valid until {formatDate(p.valid_until)}</span>}
          </div>
        </div>
        <ProposalDetailActions
          proposalId={p.id}
          status={p.status}
          clientId={p.client_id}
          total={total}
          canManage={can(session.profile.role, "proposals.manage")}
        />
      </div>

      <Card className="print:border-0 print:shadow-none">
        <CardContent className="pt-6">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-sm font-semibold">{settingsData?.company_name ?? "Devlogicx"}</div>
              <div className="mt-1 text-xs text-muted">Proposal {p.proposal_number}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">Prepared For</div>
              <div className="mt-1 text-sm font-medium">{clientName || (lead ? lead.contact_person : "—")}</div>
              {lead?.company_name && <div className="text-xs text-muted">{lead.company_name}</div>}
            </div>
          </div>

          {p.services && <Section title="Services"><p className="text-xs text-muted">{p.services}</p></Section>}
          {p.scope_of_work && <Section title="Scope of Work"><p className="whitespace-pre-wrap text-xs text-muted">{p.scope_of_work}</p></Section>}
          {p.deliverables && <Section title="Deliverables"><p className="whitespace-pre-wrap text-xs text-muted">{p.deliverables}</p></Section>}
          {p.timeline_text && <Section title="Timeline"><p className="text-xs text-muted">{p.timeline_text}</p></Section>}

          <Section title="Pricing">
            <Table>
              <THead><TR><TH>Item</TH><TH className="text-right">Qty</TH><TH className="text-right">Price</TH><TH className="text-right">Total</TH></TR></THead>
              <TBody>
                {(items as { id: string; description: string; quantity: number; unit_price: number; total: number }[]).map((it) => (
                  <TR key={it.id}>
                    <TD className="text-xs">{it.description}</TD>
                    <TD className="text-right text-xs">{it.quantity}</TD>
                    <TD className="text-right text-xs">{formatMoney(Number(it.unit_price))}</TD>
                    <TD className="text-right text-xs font-medium">{formatMoney(Number(it.total))}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <div className="mt-3 flex justify-end text-sm font-semibold">Total: {formatMoney(total)}</div>
          </Section>

          {p.payment_terms && <Section title="Payment Terms"><p className="text-xs text-muted">{p.payment_terms}</p></Section>}
          {p.terms && <Section title="Terms & Conditions"><p className="whitespace-pre-wrap text-xs text-muted">{p.terms}</p></Section>}
        </CardContent>
      </Card>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{title}</h3>
      {children}
    </div>
  );
}
