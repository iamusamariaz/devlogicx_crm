import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePortal } from "@/lib/auth";

export interface PortalContext {
  clientId: string;
}

export async function getPortalContext(): Promise<PortalContext> {
  const session = await requirePortal();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("clients")
    .select("id")
    .eq("portal_user_id", session.userId)
    .maybeSingle();
  if (!data) throw new Error("NO_CLIENT_LINK");
  return { clientId: data.id };
}
