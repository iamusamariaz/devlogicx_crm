import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/avatar";
import { LeadKanban } from "@/components/leads/kanban";
import { LEAD_SOURCES, LEAD_STATUSES, type Lead } from "@/lib/types";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Leads" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; source?: string; assigned?: string; view?: string; page?: string }>;
}) {
  const session = await requirePermission("leads.view");
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, Number(sp.page ?? 1));

  let query = supabase
    .from("leads")
    .select("*, services(name), assigned_profile:profiles!leads_assigned_to_fkey(id, full_name, avatar_url)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (sp.q) query = query.or(`contact_person.ilike.%${sp.q}%,company_name.ilike.%${sp.q}%,email.ilike.%${sp.q}%`);
  if (sp.status) query = query.eq("status", sp.status);
  if (sp.source) query = query.eq("source", sp.source);
  if (sp.assigned) query = query.eq("assigned_to", sp.assigned);

  const [{ data: leads, count }, { data: salespeople }, { data: allLeads }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name, role").in("role", ["sales_manager", "sales_rep", "admin", "super_admin"]).eq("is_active", true).order("full_name"),
    sp.view === "kanban"
      ? supabase.from("leads").select("*, services(name)").order("created_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] }),
  ]);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const canManage = can(session.profile.role, "leads.manage");

  const exportParams = new URLSearchParams();
  if (sp.q) exportParams.set("q", sp.q);
  if (sp.status) exportParams.set("status", sp.status);
  if (sp.source) exportParams.set("source", sp.source);
  if (sp.assigned) exportParams.set("assigned", sp.assigned);

  return (
    <div>
      <PageHeader
        title="Leads"
        description={`${total} lead${total === 1 ? "" : "s"} in the pipeline`}
        actions={
          <>
            <a href={`/api/leads/export?${exportParams.toString()}`}>
              <Button variant="outline"><Download className="h-4 w-4" /> Export CSV</Button>
            </a>
            {canManage && (
              <Link href="/leads/new"><Button><Plus className="h-4 w-4" /> Add Lead</Button></Link>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap items-center gap-2">
          <Input name="q" placeholder="Search contact, company, email…" defaultValue={sp.q} className="w-56" />
          <Select name="status" defaultValue={sp.status ?? ""} className="w-40">
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select name="source" defaultValue={sp.source ?? ""} className="w-40">
            <option value="">All sources</option>
            {LEAD_SOURCES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select name="assigned" defaultValue={sp.assigned ?? ""} className="w-44">
            <option value="">All salespeople</option>
            {(salespeople ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
          {sp.view && <input type="hidden" name="view" value={sp.view} />}
          <Button type="submit" variant="secondary">Filter</Button>
          {(sp.q || sp.status || sp.source || sp.assigned) && (
            <Link href="/leads" className="text-xs text-muted hover:text-foreground">Clear</Link>
          )}
        </form>
        <div className="ml-auto flex rounded-lg border border-border p-0.5">
          <Link
            href={`/leads?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}) })}`}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${sp.view !== "kanban" ? "bg-primary text-white" : "text-muted"}`}
          >
            Table
          </Link>
          <Link
            href={`/leads?view=kanban&${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.status ? { status: sp.status } : {}) })}`}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${sp.view === "kanban" ? "bg-primary text-white" : "text-muted"}`}
          >
            Kanban
          </Link>
        </div>
      </div>

      {sp.view === "kanban" ? (
        <LeadKanban leads={(allLeads ?? []) as unknown as Lead[]} canManage={canManage} />
      ) : (leads ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            title="No leads found"
            description={sp.q || sp.status || sp.source ? "Try adjusting your filters." : "Create your first lead to start building the pipeline."}
            action={canManage ? <Link href="/leads/new"><Button><Plus className="h-4 w-4" /> Add Lead</Button></Link> : undefined}
          />
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-surface shadow-sm">
            <Table>
              <THead>
                <TR>
                  <TH>Contact</TH><TH>Service</TH><TH>Source</TH><TH>Value</TH>
                  <TH>Priority</TH><TH>Status</TH><TH>Assigned</TH><TH>Follow-up</TH><TH>Created</TH>
                </TR>
              </THead>
              <TBody>
                {(leads ?? []).map((lead) => {
                  const l = lead as unknown as Lead & { assigned_profile?: { full_name: string; avatar_url: string | null } | null; services?: { name: string } | null };
                  return (
                    <TR key={l.id}>
                      <TD>
                        <Link href={`/leads/${l.id}`} className="font-medium hover:text-primary">
                          {l.contact_person}
                        </Link>
                        {l.company_name && <div className="text-[11px] text-muted">{l.company_name}</div>}
                      </TD>
                      <TD className="text-xs">{l.services?.name ?? "—"}</TD>
                      <TD className="text-xs">{titleCase(l.source)}</TD>
                      <TD className="text-xs font-medium">{l.expected_value != null ? formatMoney(Number(l.expected_value)) : "—"}</TD>
                      <TD><StatusBadge status={l.priority} /></TD>
                      <TD><StatusBadge status={l.status} /></TD>
                      <TD>
                        {l.assigned_profile ? (
                          <span className="inline-flex items-center gap-1.5 text-xs">
                            <Avatar name={l.assigned_profile.full_name} src={l.assigned_profile.avatar_url} size="sm" />
                            {l.assigned_profile.full_name}
                          </span>
                        ) : <span className="text-xs text-muted">Unassigned</span>}
                      </TD>
                      <TD className="text-xs">{formatDate(l.next_follow_up)}</TD>
                      <TD className="text-xs text-muted">{formatDate(l.created_at)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted">
              <span>Page {page} of {totalPages} · {total} leads</span>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link href={`/leads?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page - 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">
                    Previous
                  </Link>
                )}
                {page < totalPages && (
                  <Link href={`/leads?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page + 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
