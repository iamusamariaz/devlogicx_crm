import Link from "next/link";
import { Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { CLIENT_TYPES } from "@/lib/types";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";

export const metadata = { title: "Clients" };
export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; type?: string; page?: string }>;
}) {
  const session = await requirePermission("clients.view");
  const sp = await searchParams;
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, Number(sp.page ?? 1));

  let query = supabase
    .from("clients")
    .select("id, name, company_name, email, country, city, client_type, status, client_since, projects(count), invoices(total, amount_paid)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (sp.q) query = query.or(`name.ilike.%${sp.q}%,company_name.ilike.%${sp.q}%,email.ilike.%${sp.q}%`);
  if (sp.status) query = query.eq("status", sp.status);
  if (sp.type) query = query.eq("client_type", sp.type);

  const { data: clients, count } = await query;
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Clients"
        description={`${total} client${total === 1 ? "" : "s"}`}
        actions={can(session.profile.role, "clients.manage") ? (
          <Link href="/clients/new"><Button><Plus className="h-4 w-4" /> Add Client</Button></Link>
        ) : undefined}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap items-center gap-2">
          <Input name="q" placeholder="Search name, company, email…" defaultValue={sp.q} className="w-64" />
          <Select name="status" defaultValue={sp.status ?? ""} className="w-36">
            <option value="">All statuses</option>
            {["active", "inactive", "archived"].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <Select name="type" defaultValue={sp.type ?? ""} className="w-36">
            <option value="">All types</option>
            {CLIENT_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
          </Select>
          <Button type="submit" variant="secondary">Filter</Button>
          {(sp.q || sp.status || sp.type) && <Link href="/clients" className="text-xs text-muted hover:text-foreground">Clear</Link>}
        </form>
      </div>

      {(clients ?? []).length === 0 ? (
        <div className="rounded-xl border border-border bg-surface">
          <EmptyState
            title="No clients found"
            description={sp.q || sp.status || sp.type ? "Try adjusting your filters." : "Convert a won lead or add a client manually."}
            action={can(session.profile.role, "clients.manage") ? <Link href="/clients/new"><Button><Plus className="h-4 w-4" /> Add Client</Button></Link> : undefined}
          />
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-surface shadow-sm">
            <Table>
              <THead>
                <TR>
                  <TH>Client</TH><TH>Type</TH><TH>Location</TH><TH>Projects</TH>
                  <TH>Lifetime Value</TH><TH>Status</TH><TH>Client Since</TH>
                </TR>
              </THead>
              <TBody>
                {(clients ?? []).map((c) => {
                  const row = c as unknown as {
                    id: string; name: string; company_name: string | null; email: string;
                    country: string | null; city: string | null; client_type: string; status: string;
                    client_since: string; projects?: { count: number }[]; invoices?: { total: number; amount_paid: number }[];
                  };
                  const ltv = (row.invoices ?? []).reduce((acc, i) => acc + Number(i.amount_paid ?? 0), 0);
                  return (
                    <TR key={row.id}>
                      <TD>
                        <Link href={`/clients/${row.id}`} className="font-medium hover:text-primary">{row.name}</Link>
                        {row.company_name && <div className="text-[11px] text-muted">{row.company_name}</div>}
                      </TD>
                      <TD className="text-xs">{titleCase(row.client_type)}</TD>
                      <TD className="text-xs">{[row.city, row.country].filter(Boolean).join(", ") || "—"}</TD>
                      <TD className="text-xs">{row.projects?.[0]?.count ?? 0}</TD>
                      <TD className="text-xs font-medium">{formatMoney(ltv)}</TD>
                      <TD><StatusBadge status={row.status} /></TD>
                      <TD className="text-xs text-muted">{formatDate(row.client_since)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted">
              <span>Page {page} of {totalPages} · {total} clients</span>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link href={`/clients?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page - 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Previous</Link>
                )}
                {page < totalPages && (
                  <Link href={`/clients?${new URLSearchParams({ ...(sp as Record<string, string>), page: String(page + 1) }).toString()}`} className="rounded-lg border border-border bg-surface px-3 py-1.5 font-medium hover:text-foreground">Next</Link>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
