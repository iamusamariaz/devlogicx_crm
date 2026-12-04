import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Scheduled automation engine. Protect with CRON_SECRET:
 *   GET /api/cron/automation?secret=<CRON_SECRET>
 * or with a Supabase pg_cron / external scheduler. Requires SUPABASE_SERVICE_ROLE_KEY.
 *
 * Rules executed:
 *  - stale_lead_followup: leads with no activity for N days -> reminder notification for the assigned salesperson
 *  - task_deadline_reminder: tasks due within 24h -> notify assignee
 *  - invoice_overdue: mark past-due sent/partially_paid invoices as overdue + notify accountants/admins
 */

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const url = new URL(request.url);
  const provided = url.searchParams.get("secret")
    ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (secret && provided !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET is not configured; automation route is disabled." }, { status: 503 });
  }

  let supabase;
  try {
    supabase = createSupabaseAdminClient();
  } catch {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not configured." }, { status: 503 });
  }

  const now = new Date();
  const results: Record<string, number> = { stale_leads: 0, deadline_tasks: 0, overdue_invoices: 0 };

  const { data: rules } = await supabase.from("automation_rules").select("id, trigger, config, is_enabled");
  const enabled = new Map(
    ((rules ?? []) as Array<{ trigger: string; config: Record<string, unknown>; is_enabled: boolean }>)
      .filter((r) => r.is_enabled)
      .map((r) => [r.trigger, r.config])
  );

  // 1. Stale lead follow-ups
  if (enabled.has("lead.stale")) {
    const days = Number(enabled.get("lead_stale")?.days ?? 7);
    const cutoff = new Date(now.getTime() - days * 86400000).toISOString();
    const { data: staleLeads } = await supabase
      .from("leads")
      .select("id, company_name, assigned_to, last_activity:lead_activities(created_at)")
      .in("status", ["new", "contacted", "qualified", "proposal_sent", "negotiation"])
      .order("created_at");
    const staleFiltered = ((staleLeads ?? []) as unknown as Array<{
      id: string; company_name: string; assigned_to: string | null;
      last_activity?: { created_at: string }[] | { created_at: string } | null;
    }>).filter((l) => {
      const last = Array.isArray(l.last_activity) ? l.last_activity[0]?.created_at : l.last_activity?.created_at;
      const reference = last ?? null;
      return !reference || reference < cutoff;
    });
    for (const lead of staleFiltered) {
      if (!lead.assigned_to) continue;
      await supabase.from("notifications").insert({
        user_id: lead.assigned_to,
        title: "Lead follow-up reminder",
        body: `${lead.company_name} has had no activity for ${days} days.`,
        link: `/leads/${lead.id}`,
      });
      results.stale_leads += 1;
    }
  }

  // 2. Task deadline reminders (due within 24h, not completed)
  if (enabled.has("task.deadline_approaching")) {
    const soon = new Date(now.getTime() + 86400000).toISOString().slice(0, 10);
    const { data: dueTasks } = await supabase
      .from("tasks")
      .select("id, title, assigned_to")
      .neq("status", "completed")
      .gte("due_date", now.toISOString().slice(0, 10))
      .lte("due_date", soon);
    for (const task of ((dueTasks ?? []) as Array<{ id: string; title: string; assigned_to: string | null }>)) {
      if (!task.assigned_to) continue;
      await supabase.from("notifications").insert({
        user_id: task.assigned_to,
        title: "Task due soon",
        body: `"${task.title}" is due within 24 hours.`,
        link: `/tasks/${task.id}`,
      });
      results.deadline_tasks += 1;
    }
  }

  // 3. Invoice overdue marking + notifications
  if (enabled.has("invoice.overdue")) {
    const today = now.toISOString().slice(0, 10);
    const { data: overdue } = await supabase
      .from("invoices")
      .select("id, invoice_number, due_date, client_id")
      .in("status", ["sent", "partially_paid"])
      .lt("due_date", today);
    for (const invoice of ((overdue ?? []) as Array<{ id: string; invoice_number: string; client_id: string }>)) {
      await supabase.from("invoices").update({ status: "overdue" }).eq("id", invoice.id);
      const { data: accountants } = await supabase
        .from("profiles")
        .select("id")
        .in("role", ["accountant", "admin", "super_admin"]);
      for (const p of ((accountants ?? []) as Array<{ id: string }>)) {
        await supabase.from("notifications").insert({
          user_id: p.id,
          title: "Invoice overdue",
          body: `${invoice.invoice_number} passed its due date.`,
          link: `/invoices/${invoice.id}`,
        });
      }
      results.overdue_invoices += 1;
    }
  }

  await supabase.from("automation_rules").update({ last_run_at: now.toISOString() }).eq("is_enabled", true);

  return NextResponse.json({ ok: true, ran_at: now.toISOString(), ...results });
}
