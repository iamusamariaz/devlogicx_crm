import { AppShell } from "@/components/layout/app-shell";
import { requireStaff } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireStaff();
  return (
    <AppShell
      name={session.profile.full_name}
      email={session.email}
      role={session.profile.role}
      avatarUrl={session.profile.avatar_url}
    >
      {children}
    </AppShell>
  );
}
