import { cn } from "@/lib/utils";

const colors: Record<string, string> = {
  gray: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  primary: "bg-primary-soft text-primary dark:text-indigo-300",
  success: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
  warning: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  danger: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  info: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-400",
};

export function Badge({
  color = "gray",
  className,
  children,
}: {
  color?: keyof typeof colors;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        colors[color],
        className
      )}
    >
      {children}
    </span>
  );
}

const STATUS_COLORS: Record<string, keyof typeof colors> = {
  new: "info", contacted: "info", qualified: "primary", proposal_sent: "warning",
  negotiation: "warning", won: "success", lost: "danger", on_hold: "gray",
  not_started: "gray", planning: "info", in_progress: "primary", client_review: "warning",
  revision: "warning", completed: "success", cancelled: "danger",
  todo: "gray", in_review: "warning", blocked: "danger",
  draft: "gray", sent: "info", viewed: "info", partially_paid: "warning", paid: "success", overdue: "danger",
  accepted: "success", rejected: "danger", expired: "gray",
  open: "info", waiting_client: "warning", resolved: "success", closed: "gray",
  active: "success", inactive: "gray", archived: "gray", terminated: "danger", probation: "warning", on_leave: "warning",
  low: "gray", medium: "info", high: "warning", urgent: "danger",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const label = status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return <Badge color={STATUS_COLORS[status] ?? "gray"} className={className}>{label}</Badge>;
}
