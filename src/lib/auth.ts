import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { can, type Permission } from "@/lib/rbac";
import type { Profile } from "@/lib/types";

export interface SessionContext {
  userId: string;
  email: string;
  profile: Profile;
}

export async function getSession(): Promise<SessionContext | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) return null;
  return { userId: user.id, email: user.email ?? profile.email, profile: profile as Profile };
}

export async function requireSession(): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requirePermission(permission: Permission): Promise<SessionContext> {
  const session = await requireSession();
  if (!can(session.profile.role, permission)) redirect("/403");
  return session;
}

export async function requireStaff(): Promise<SessionContext> {
  const session = await requireSession();
  if (session.profile.role === "client") redirect("/portal");
  return session;
}

export async function requirePortal(): Promise<SessionContext> {
  const session = await requireSession();
  if (session.profile.role !== "client") redirect("/dashboard");
  return session;
}

/** For server actions: throws instead of redirecting so the client can show an error. */
export async function assertPermission(permission: Permission): Promise<SessionContext> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated. Please sign in again.");
  if (!can(session.profile.role, permission)) {
    throw new Error("You do not have permission to perform this action.");
  }
  return session;
}
