import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Access denied" };

export default async function ForbiddenPage() {
  const session = await getSession();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="rounded-full bg-red-100 p-5 text-danger dark:bg-red-950">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <div>
        <h1 className="text-lg font-semibold">Access denied</h1>
        <p className="mt-1 max-w-sm text-sm text-muted">
          You don&apos;t have permission to view this page. If you believe this is a mistake, contact an administrator.
        </p>
      </div>
      <a href={session?.profile.role === "client" ? "/portal" : "/dashboard"}>
        <Button variant="outline">Back to dashboard</Button>
      </a>
    </div>
  );
}
