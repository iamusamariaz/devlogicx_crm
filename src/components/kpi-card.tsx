import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function KpiCard({
  label,
  value,
  icon,
  trend,
  tone = "default",
}: {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: { value: number; goodWhenUp?: boolean };
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const toneClasses = {
    default: "text-primary bg-primary-soft",
    success: "text-success bg-green-100 dark:bg-green-950",
    warning: "text-warning bg-amber-100 dark:bg-amber-950",
    danger: "text-danger bg-red-100 dark:bg-red-950",
  }[tone];

  return (
    <div className="rounded-xl border border-border bg-surface p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted">{label}</span>
        {icon && <span className={cn("rounded-lg p-1.5", toneClasses)}>{icon}</span>}
      </div>
      <div className="mt-2 text-xl font-semibold tracking-tight">{value}</div>
      {trend && (
        <div
          className={cn(
            "mt-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium",
            trend.value >= 0 === (trend.goodWhenUp ?? true) ? "text-success" : "text-danger"
          )}
        >
          {trend.value >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {Math.abs(trend.value)}% vs last period
        </div>
      )}
    </div>
  );
}
