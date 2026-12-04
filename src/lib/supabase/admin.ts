import { createClient } from "@supabase/supabase-js";

/**
 * Admin client using the service-role key. Server-only: bypasses RLS.
 * Used for admin operations (inviting users, automation jobs, signed URLs).
 */
export function createSupabaseAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set. Admin operations (user invites, automation) are unavailable."
    );
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    key,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
