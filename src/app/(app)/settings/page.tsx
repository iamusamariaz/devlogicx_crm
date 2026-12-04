import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import {
  ProfileForm, PasswordForm, CompanyForm, AddServiceForm,
  ToggleServiceButton, AddDepartmentForm, ToggleAutomationButton,
} from "@/components/settings/settings-forms";
import { titleCase, formatDateTime } from "@/lib/utils";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

const TABS = [
  { key: "profile", label: "Profile", adminOnly: false },
  { key: "company", label: "Company", adminOnly: true },
  { key: "services", label: "Services & Departments", adminOnly: true },
  { key: "automations", label: "Automations", adminOnly: true },
];

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await requirePermission("team.view");
  const isAdmin = ["super_admin", "admin"].includes(session.profile.role);
  const { tab } = await searchParams;
  const active = isAdmin && tab && TABS.some((t) => t.key === tab && t.adminOnly) ? tab : "profile";
  const supabase = await createSupabaseServerClient();

  const [{ data: services }, { data: departments }, { data: rules }, { data: settings }] = await Promise.all([
    supabase.from("services").select("*").order("name"),
    supabase.from("departments").select("*").order("name"),
    supabase.from("automation_rules").select("*").order("name"),
    isAdmin ? supabase.from("company_settings").select("*").eq("id", 1).single() : Promise.resolve({ data: null }),
  ]);

  return (
    <div>
      <PageHeader title="Settings" description="Your account, company configuration and automations." />

      {isAdmin && (
        <div className="mb-6 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`/settings?tab=${t.key}`}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${active === t.key ? "border-primary bg-primary text-white" : "border-border bg-surface text-muted hover:text-foreground"}`}
            >
              {t.label}
            </Link>
          ))}
        </div>
      )}

      {active === "profile" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-sm">Profile</CardTitle></CardHeader>
            <CardContent>
              <div className="mb-4 text-xs text-muted">
                Signed in as <span className="font-medium text-foreground">{session.profile.email}</span> ·{" "}
                <Badge color="primary">{titleCase(session.profile.role)}</Badge>
              </div>
              <ProfileForm
                fullName={session.profile.full_name}
                phone={session.profile.phone}
                jobTitle={session.profile.job_title}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Change Password</CardTitle></CardHeader>
            <CardContent><PasswordForm /></CardContent>
          </Card>
        </div>
      )}

      {active === "company" && isAdmin && settings && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Company Information & Financial Defaults</CardTitle></CardHeader>
          <CardContent>
            <CompanyForm
              settings={settings as unknown as {
                company_name: string; primary_color: string; default_currency: string;
                supported_currencies: string[]; tax_rate: number; tax_label: string;
                invoice_prefix: string; proposal_prefix: string;
                email_from_name: string | null; email_from_address: string | null;
              }}
            />
          </CardContent>
        </Card>
      )}

      {active === "services" && isAdmin && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="text-sm">Services ({services?.length ?? 0})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <AddServiceForm />
              <div className="divide-y divide-border rounded-lg border border-border">
                {(services ?? []).map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-3 py-2">
                    <span className="text-xs font-medium">{s.name}</span>
                    <div className="flex items-center gap-2">
                      <Badge color={s.is_active ? "success" : "gray"}>{s.is_active ? "Active" : "Inactive"}</Badge>
                      <ToggleServiceButton id={s.id} isActive={s.is_active} />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-sm">Departments ({departments?.length ?? 0})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <AddDepartmentForm />
              <div className="divide-y divide-border rounded-lg border border-border">
                {(departments ?? []).map((d) => (
                  <div key={d.id} className="px-3 py-2 text-xs font-medium">{d.name}</div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {active === "automations" && isAdmin && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Automation Rules</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-3 text-[11px] text-muted">
              Real-time rules (assignment notifications, payment status) run inline. Scheduled rules (stale leads,
              deadline reminders, invoice overdue) run via <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">/api/cron/automation</code>.
            </p>
            <div className="divide-y divide-border rounded-lg border border-border">
              {(rules ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <div className="text-xs font-medium">{r.name}</div>
                    <div className="text-[11px] text-muted">
                      Trigger: {titleCase(r.trigger)}
                      {r.last_run_at ? ` · Last run ${formatDateTime(r.last_run_at)}` : " · Never run"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.is_enabled ? "active" : "inactive"} />
                    <ToggleAutomationButton id={r.id} isEnabled={r.is_enabled} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
