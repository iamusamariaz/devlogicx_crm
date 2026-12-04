import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ leads: [], clients: [], projects: [], tasks: [], invoices: [], proposals: [], team: [], tickets: [] });

  const supabase = await createSupabaseServerClient();
  const like = `%${q}%`;
  const role = session.profile.role;

  const [leads, clients, projects, tasks, invoices, proposals, team, tickets] = await Promise.all([
    can(role, "leads.view")
      ? supabase.from("leads").select("id, contact_person, company_name").or(`contact_person.ilike.${like},company_name.ilike.${like},email.ilike.${like}`).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "clients.view")
      ? supabase.from("clients").select("id, name, company_name").or(`name.ilike.${like},company_name.ilike.${like},email.ilike.${like}`).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "projects.view")
      ? supabase.from("projects").select("id, name").ilike("name", like).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "tasks.view")
      ? supabase.from("tasks").select("id, title").ilike("title", like).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "invoices.view")
      ? supabase.from("invoices").select("id, invoice_number").ilike("invoice_number", like).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "proposals.view")
      ? supabase.from("proposals").select("id, proposal_number, title").or(`title.ilike.${like},proposal_number.ilike.${like}`).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "team.view")
      ? supabase.from("profiles").select("id, full_name, email").or(`full_name.ilike.${like},email.ilike.${like}`).eq("is_active", true).limit(5)
      : Promise.resolve({ data: [] }),
    can(role, "tickets.view")
      ? supabase.from("support_tickets").select("id, ticket_number, subject").or(`subject.ilike.${like},ticket_number.ilike.${like}`).limit(5)
      : Promise.resolve({ data: [] }),
  ]);

  return NextResponse.json({
    leads: (leads.data ?? []).map((r: { id: string; contact_person: string; company_name: string | null }) => ({
      id: r.id, label: `${r.contact_person}${r.company_name ? ` — ${r.company_name}` : ""}`,
    })),
    clients: (clients.data ?? []).map((r: { id: string; name: string; company_name: string | null }) => ({
      id: r.id, label: r.company_name ? `${r.name} — ${r.company_name}` : r.name,
    })),
    projects: (projects.data ?? []).map((r: { id: string; name: string }) => ({ id: r.id, label: r.name })),
    tasks: (tasks.data ?? []).map((r: { id: string; title: string }) => ({ id: r.id, label: r.title })),
    invoices: (invoices.data ?? []).map((r: { id: string; invoice_number: string }) => ({ id: r.id, label: r.invoice_number })),
    proposals: (proposals.data ?? []).map((r: { id: string; proposal_number: string; title: string }) => ({ id: r.id, label: `${r.proposal_number} — ${r.title}` })),
    team: (team.data ?? []).map((r: { id: string; full_name: string; email: string }) => ({ id: r.id, label: `${r.full_name} (${r.email})` })),
    tickets: (tickets.data ?? []).map((r: { id: string; ticket_number: string; subject: string }) => ({ id: r.id, label: `${r.ticket_number} — ${r.subject}` })),
  });
}
