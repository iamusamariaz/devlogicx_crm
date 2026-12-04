import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone, Globe, MapPin, Building2 } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Avatar } from "@/components/avatar";
import { LeadDetailActions } from "@/components/leads/lead-detail-actions";
import type { Lead, Service, Profile } from "@/lib/types";
import { formatDate, formatDateTime, formatMoney, titleCase } from "@/lib/utils";

export const dynamic = "force-dynamic";

const ACTIVITY_ICONS: Record<string, string> = {
  call: "📞", email: "✉️", whatsapp: "💬", meeting: "📅", note: "📝",
  follow_up: "🔔", status_change: "🔀", file: "📎", system: "⚙️",
};

export default async function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("leads.view");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: lead }, { data: activities }, { data: services }, { data: salespeople }] = await Promise.all([
    supabase.from("leads").select("*, services(name), assigned_profile:profiles!leads_assigned_to_fkey(id, full_name, avatar_url)").eq("id", id).maybeSingle(),
    supabase.from("lead_activities").select("*, profiles(full_name)").eq("lead_id", id).order("activity_date", { ascending: false }),
    supabase.from("services").select("id, name, description, is_active").order("name"),
    supabase.from("profiles").select("id, full_name, role").in("role", ["sales_manager", "sales_rep", "admin", "super_admin"]).eq("is_active", true).order("full_name"),
  ]);

  if (!lead) notFound();
  const l = lead as unknown as Lead & {
    services?: { name: string } | null;
    assigned_profile?: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
  };

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/leads" className="mb-4 inline-flex items-center gap-1 text-xs text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to leads
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Avatar name={l.contact_person} size="lg" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{l.contact_person}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
              {l.company_name && (
                <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />{l.company_name}</span>
              )}
              <StatusBadge status={l.status} />
              <StatusBadge status={l.priority} />
              <span>Created {formatDate(l.created_at)}</span>
            </div>
          </div>
        </div>
        <LeadDetailActions
          lead={l}
          services={(services ?? []) as Service[]}
          salespeople={(salespeople ?? []) as Pick<Profile, "id" | "full_name" | "role">[]}
          canManage={can(session.profile.role, "leads.manage")}
          canConvert={can(session.profile.role, "clients.manage")}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Contact Details</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {l.email && (
                <a href={`mailto:${l.email}`} className="flex items-center gap-2 hover:text-primary"><Mail className="h-3.5 w-3.5 text-muted" />{l.email}</a>
              )}
              {l.phone && (
                <a href={`tel:${l.phone}`} className="flex items-center gap-2 hover:text-primary"><Phone className="h-3.5 w-3.5 text-muted" />{l.phone}</a>
              )}
              {l.whatsapp && (
                <a href={`https://wa.me/${l.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary">
                  <span className="text-[13px]">💬</span>{l.whatsapp}
                </a>
              )}
              {l.website_url && (
                <a href={l.website_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary"><Globe className="h-3.5 w-3.5 text-muted" />{l.website_url}</a>
              )}
              {(l.city || l.country) && (
                <span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-muted" />{[l.city, l.country].filter(Boolean).join(", ")}</span>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Deal Details</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between"><span className="text-muted">Required Service</span><span className="font-medium">{l.services?.name ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Source</span><span className="font-medium">{titleCase(l.source)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Industry</span><span className="font-medium">{l.industry ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-muted">Est. Budget</span><span className="font-medium">{formatMoney(l.estimated_budget == null ? null : Number(l.estimated_budget))}</span></div>
              <div className="flex justify-between"><span className="text-muted">Expected Value</span><span className="font-medium">{formatMoney(l.expected_value == null ? null : Number(l.expected_value))}</span></div>
              <div className="flex justify-between"><span className="text-muted">Next Follow-up</span><span className="font-medium">{formatDate(l.next_follow_up)}</span></div>
              <div className="flex justify-between">
                <span className="text-muted">Assigned To</span>
                <span className="font-medium">{l.assigned_profile?.full_name ?? "Unassigned"}</span>
              </div>
            </CardContent>
          </Card>

          {l.notes && (
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent><p className="whitespace-pre-wrap text-xs text-muted">{l.notes}</p></CardContent>
            </Card>
          )}
        </div>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Activity Timeline</CardTitle></CardHeader>
          <CardContent>
            {(activities ?? []).length === 0 ? (
              <p className="py-8 text-center text-xs text-muted">No activity logged yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-5">
                {(activities ?? []).map((a) => {
                  const act = a as { id: string; type: string; subject: string | null; description: string | null; activity_date: string; profiles?: { full_name: string } | null };
                  return (
                    <li key={act.id} className="relative">
                      <span className="absolute -left-[27px] flex h-5 w-5 items-center justify-center rounded-full border border-border bg-surface text-[10px]">
                        {ACTIVITY_ICONS[act.type] ?? "•"}
                      </span>
                      <div className="text-xs font-medium">{act.subject ?? titleCase(act.type)}</div>
                      {act.description && <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted">{act.description}</p>}
                      <div className="mt-1 text-[10px] text-muted">
                        {formatDateTime(act.activity_date)} · {act.profiles?.full_name ?? "System"}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
