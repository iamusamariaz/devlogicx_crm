import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone, Globe, MapPin, Building2 } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/avatar";
import { ClientDetailActions } from "@/components/clients/client-detail-actions";
import { formatDate, formatMoney, titleCase } from "@/lib/utils";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = ["overview", "projects", "invoices", "payments", "files", "activities"] as const;

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await requirePermission("clients.view");
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  const tab = (TABS as readonly string[]).includes(rawTab ?? "") ? rawTab! : "overview";
  const supabase = await createSupabaseServerClient();

  const [{ data: client }, { data: managers }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("id, full_name").in("role", ["super_admin", "admin", "sales_manager", "project_manager"]).eq("is_active", true).order("full_name"),
  ]);
  if (!client) notFound();
  const c = client as unknown as Record<string, unknown>;
  const clientId = c.id as string;

  const [projects, invoices, payments, files, activities] = await Promise.all([
    tab === "projects" || tab === "overview"
      ? supabase.from("projects").select("id, name, status, deadline, final_price, currency, progress").eq("client_id", clientId).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "invoices" || tab === "overview"
      ? supabase.from("invoices").select("id, invoice_number, invoice_date, due_date, total, amount_paid, currency, status").eq("client_id", clientId).order("invoice_date", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "payments" || tab === "overview"
      ? supabase.from("payments").select("id, amount, currency, method, paid_at, reference").eq("client_id", clientId).order("paid_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "files"
      ? supabase.from("files").select("id, name, size_bytes, visibility, created_at").eq("client_id", clientId).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    tab === "activities" || tab === "overview"
      ? supabase.from("client_activities").select("*, profiles(full_name)").eq("client_id", clientId).order("activity_date", { ascending: false }).limit(20)
      : Promise.resolve({ data: [] }),
  ]);

  const ltv = (invoices.data ?? []).reduce((acc: number, i) => acc + (Number((i as { amount_paid: number }).amount_paid) || 0), 0);
  const outstanding = (invoices.data ?? []).reduce((acc: number, i) => {
    const inv = i as { total: number; amount_paid: number; status: string };
    return acc + (["sent", "partially_paid", "overdue"].includes(inv.status) ? Number(inv.total) - Number(inv.amount_paid) : 0);
  }, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/clients" className="mb-4 inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to clients
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Avatar name={String(c.name)} size="lg" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{String(c.name)}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
              {c.company_name ? <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />{String(c.company_name)}</span> : null}
              <Badge color="primary">{titleCase(String(c.client_type))}</Badge>
              <StatusBadge status={String(c.status)} />
              <span>Client since {formatDate(String(c.client_since))}</span>
            </div>
          </div>
        </div>
        <ClientDetailActions
          client={c as never}
          managers={(managers ?? []) as { id: string; full_name: string }[]}
          canManage={can(session.profile.role, "clients.manage")}
          canPortal={can(session.profile.role, "team.manage")}
        />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Lifetime Value", value: formatMoney(ltv) },
          { label: "Outstanding Balance", value: formatMoney(outstanding) },
          { label: "Projects", value: String((projects.data ?? []).length) },
          { label: "Invoices", value: String((invoices.data ?? []).length) },
        ].map((s) => (
          <div key={s.label} className="rounded-xl border border-border bg-surface p-3 shadow-sm">
            <div className="text-[11px] text-muted">{s.label}</div>
            <div className="mt-1 text-base font-semibold">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="mb-4 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/clients/${clientId}?tab=${t}`}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-xs font-medium capitalize transition-colors",
              tab === t ? "border-primary text-primary" : "border-transparent text-muted hover:text-foreground"
            )}
          >
            {t}
          </Link>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>Contact Information</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <a href={`mailto:${String(c.email)}`} className="flex items-center gap-2 hover:text-primary"><Mail className="h-3.5 w-3.5 text-muted" />{String(c.email)}</a>
              {c.phone ? <a href={`tel:${String(c.phone)}`} className="flex items-center gap-2 hover:text-primary"><Phone className="h-3.5 w-3.5 text-muted" />{String(c.phone)}</a> : null}
              {c.website ? <a href={String(c.website)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary"><Globe className="h-3.5 w-3.5 text-muted" />{String(c.website)}</a> : null}
              {(c.city || c.country) ? <span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-muted" />{[c.city, c.country].filter(Boolean).join(", ")}</span> : null}
              {c.billing_address ? <p className="mt-2 border-t border-border pt-2 text-muted">{String(c.billing_address)}</p> : null}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Recent Projects</CardTitle></CardHeader>
            <CardContent>
              {(projects.data ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">No projects yet.</p>
              ) : (
                <Table>
                  <THead><TR><TH>Project</TH><TH>Status</TH><TH>Progress</TH><TH>Deadline</TH></TR></THead>
                  <TBody>
                    {(projects.data ?? []).slice(0, 5).map((p) => {
                      const pr = p as { id: string; name: string; status: string; deadline: string | null; progress: number };
                      return (
                        <TR key={pr.id}>
                          <TD><Link href={`/projects/${pr.id}`} className="text-xs font-medium hover:text-primary">{pr.name}</Link></TD>
                          <TD><StatusBadge status={pr.status} /></TD>
                          <TD className="text-xs">{pr.progress}%</TD>
                          <TD className="text-xs">{formatDate(pr.deadline)}</TD>
                        </TR>
                      );
                    })}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "projects" && (
        <Card><CardContent className="pt-5">
          {(projects.data ?? []).length === 0 ? <p className="py-8 text-center text-xs text-muted">No projects.</p> : (
            <Table>
              <THead><TR><TH>Project</TH><TH>Status</TH><TH>Progress</TH><TH>Value</TH><TH>Deadline</TH></TR></THead>
              <TBody>
                {(projects.data ?? []).map((p) => {
                  const pr = p as { id: string; name: string; status: string; deadline: string | null; progress: number; final_price: number; currency: string };
                  return (
                    <TR key={pr.id}>
                      <TD><Link href={`/projects/${pr.id}`} className="text-xs font-medium hover:text-primary">{pr.name}</Link></TD>
                      <TD><StatusBadge status={pr.status} /></TD>
                      <TD className="text-xs">{pr.progress}%</TD>
                      <TD className="text-xs">{formatMoney(Number(pr.final_price), pr.currency)}</TD>
                      <TD className="text-xs">{formatDate(pr.deadline)}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </CardContent></Card>
      )}

      {(tab === "invoices" || tab === "payments" || tab === "files" || tab === "activities") && (
        <Card><CardContent className="pt-5">
          {tab === "invoices" && (
            (invoices.data ?? []).length === 0 ? <p className="py-8 text-center text-xs text-muted">No invoices.</p> : (
              <Table>
                <THead><TR><TH>Invoice</TH><TH>Date</TH><TH>Due</TH><TH>Total</TH><TH>Paid</TH><TH>Status</TH></TR></THead>
                <TBody>
                  {(invoices.data ?? []).map((i) => {
                    const inv = i as { id: string; invoice_number: string; invoice_date: string; due_date: string | null; total: number; amount_paid: number; currency: string; status: string };
                    return (
                      <TR key={inv.id}>
                        <TD><Link href={`/invoices/${inv.id}`} className="text-xs font-medium text-primary hover:underline">{inv.invoice_number}</Link></TD>
                        <TD className="text-xs">{formatDate(inv.invoice_date)}</TD>
                        <TD className="text-xs">{formatDate(inv.due_date)}</TD>
                        <TD className="text-xs font-medium">{formatMoney(Number(inv.total), inv.currency)}</TD>
                        <TD className="text-xs">{formatMoney(Number(inv.amount_paid), inv.currency)}</TD>
                        <TD><StatusBadge status={inv.status} /></TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )
          )}
          {tab === "payments" && (
            (payments.data ?? []).length === 0 ? <p className="py-8 text-center text-xs text-muted">No payments.</p> : (
              <Table>
                <THead><TR><TH>Date</TH><TH>Method</TH><TH>Reference</TH><TH className="text-right">Amount</TH></TR></THead>
                <TBody>
                  {(payments.data ?? []).map((p) => {
                    const pay = p as { id: string; paid_at: string; method: string; reference: string | null; amount: number; currency: string };
                    return (
                      <TR key={pay.id}>
                        <TD className="text-xs">{formatDate(pay.paid_at)}</TD>
                        <TD className="text-xs">{titleCase(pay.method)}</TD>
                        <TD className="text-xs text-muted">{pay.reference ?? "—"}</TD>
                        <TD className="text-right text-xs font-medium text-success">{formatMoney(Number(pay.amount), pay.currency)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )
          )}
          {tab === "files" && (
            (files.data ?? []).length === 0 ? <p className="py-8 text-center text-xs text-muted">No files uploaded.</p> : (
              <Table>
                <THead><TR><TH>File</TH><TH>Size</TH><TH>Visibility</TH><TH>Uploaded</TH></TR></THead>
                <TBody>
                  {(files.data ?? []).map((f) => {
                    const file = f as { id: string; name: string; size_bytes: number | null; visibility: string; created_at: string };
                    return (
                      <TR key={file.id}>
                        <TD className="text-xs font-medium">{file.name}</TD>
                        <TD className="text-xs text-muted">{file.size_bytes ? `${Math.round(file.size_bytes / 1024)} KB` : "—"}</TD>
                        <TD><Badge color={file.visibility === "client" ? "success" : "gray"}>{titleCase(file.visibility)}</Badge></TD>
                        <TD className="text-xs text-muted">{formatDate(file.created_at)}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )
          )}
          {tab === "activities" && (
            (activities.data ?? []).length === 0 ? <p className="py-8 text-center text-xs text-muted">No activities logged.</p> : (
              <ol className="relative space-y-4 border-l border-border pl-5">
                {(activities.data ?? []).map((a) => {
                  const act = a as { id: string; type: string; subject: string | null; description: string | null; activity_date: string; profiles?: { full_name: string } | null };
                  return (
                    <li key={act.id} className="relative">
                      <span className="absolute -left-[27px] mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-border bg-surface text-[9px]">•</span>
                      <div className="text-xs font-medium">{act.subject ?? titleCase(act.type)}</div>
                      {act.description && <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted">{act.description}</p>}
                      <div className="mt-1 text-[10px] text-muted">{formatDate(act.activity_date)} · {((act.profiles as unknown as { full_name: string }[] | null)?.[0]?.full_name) ?? "System"}</div>
                    </li>
                  );
                })}
              </ol>
            )
          )}
        </CardContent></Card>
      )}
    </div>
  );
}
