import { requirePortal } from "@/lib/auth";
import { PortalShell } from "@/components/portal/portal-shell";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePortal();
  const supabase = await createSupabaseServerClient();
  const { data: client } = await supabase
    .from("clients")
    .select("company_name, client_name")
    .eq("portal_user_id", session.userId)
    .maybeSingle();

  return (
    <PortalShell userName={session.profile.full_name} companyName={client?.company_name ?? client?.client_name ?? ""}>
      {children}
    </PortalShell>
  );
}
