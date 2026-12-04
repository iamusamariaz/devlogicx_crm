import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { toCSV } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session || !can(session.profile.role, "leads.view")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = new URL(request.url).searchParams;
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("leads")
    .select("*, services(name), profiles(full_name)")
    .order("created_at", { ascending: false });

  const status = sp.get("status");
  const source = sp.get("source");
  const assigned = sp.get("assigned");
  const q = sp.get("q");
  if (status) query = query.eq("status", status);
  if (source) query = query.eq("source", source);
  if (assigned) query = query.eq("assigned_to", assigned);
  if (q) query = query.or(`contact_person.ilike.%${q}%,company_name.ilike.%${q}%,email.ilike.%${q}%`);

  const { data } = await query.limit(5000);

  const csv = toCSV(
    (data ?? []).map((l: Record<string, unknown>) => {
      const svc = l.services as { name: string } | null;
      const prof = l.profiles as { full_name: string } | null;
      return {
        contact_person: l.contact_person,
        company_name: l.company_name,
        email: l.email,
        phone: l.phone,
        whatsapp: l.whatsapp,
        website: l.website_url,
        country: l.country,
        city: l.city,
        industry: l.industry,
        service: svc?.name ?? "",
        source: l.source,
        estimated_budget: l.estimated_budget,
        expected_value: l.expected_value,
        priority: l.priority,
        status: l.status,
        assigned_to: prof?.full_name ?? "",
        next_follow_up: l.next_follow_up,
        notes: l.notes,
        created_at: l.created_at,
      };
    })
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
