import { requirePortal } from "@/lib/auth";
import { getPortalContext } from "@/lib/portal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileForm, PasswordForm } from "@/components/settings/settings-forms";

export const metadata = { title: "Portal Profile" };
export const dynamic = "force-dynamic";

export default async function PortalProfilePage() {
  const session = await requirePortal();
  const supabase = await createSupabaseServerClient();
  const { data: client } = await supabase
    .from("clients")
    .select("company_name, email, phone, billing_address")
    .eq("portal_user_id", session.userId)
    .maybeSingle();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="text-sm">Your Profile</CardTitle></CardHeader>
        <CardContent>
          <ProfileForm
            fullName={session.profile.full_name}
            phone={(client as unknown as { phone: string | null } | null)?.phone ?? session.profile.phone}
            jobTitle={session.profile.job_title}
          />
        </CardContent>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">Account</CardTitle></CardHeader>
          <CardContent className="text-xs text-muted">
            <div className="flex justify-between border-b border-border py-1.5"><span>Email</span><span>{session.profile.email}</span></div>
            <div className="flex justify-between border-b border-border py-1.5"><span>Company</span><span>{(client as unknown as { company_name: string } | null)?.company_name ?? "—"}</span></div>
            <div className="flex justify-between py-1.5"><span>Billing Address</span><span className="text-right">{(client as unknown as { billing_address: string | null } | null)?.billing_address ?? "—"}</span></div>
            <p className="mt-2">To update company details, contact your account manager.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">Change Password</CardTitle></CardHeader>
          <CardContent><PasswordForm /></CardContent>
        </Card>
      </div>
    </div>
  );
}
