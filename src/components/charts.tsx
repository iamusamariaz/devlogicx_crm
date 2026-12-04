"use client";

import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from "recharts";
import { titleCase } from "@/lib/utils";

const COLORS = ["#635BFF", "#0ea5e9", "#16a34a", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6", "#64748b", "#ec4899", "#f97316"];

const tooltipStyle = {
  borderRadius: 10,
  border: "1px solid #e2e8f0",
  fontSize: 12,
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
};

export function RevenueChart({ data }: { data: { month: string; revenue: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#635BFF" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#635BFF" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={50} tickFormatter={(v: number) => `${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`$${v.toLocaleString()}`, "Revenue"]} />
        <Area type="monotone" dataKey="revenue" stroke="#635BFF" strokeWidth={2} fill="url(#rev)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function FunnelChart({ data }: { data: { status: string; count: number }[] }) {
  const order = ["new", "contacted", "qualified", "proposal_sent", "negotiation", "won"];
  const sorted = order.map((s) => data.find((d) => d.status === s) ?? { status: s, count: 0 });
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={sorted} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
        <YAxis type="category" dataKey="status" tickFormatter={titleCase} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={90} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v, "Leads"]} labelFormatter={titleCase} />
        <Bar dataKey="count" fill="#635BFF" radius={[0, 6, 6, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function StatusPie({ data }: { data: { status: string; count: number }[] }) {
  const withData = data.filter((d) => d.count > 0);
  if (withData.length === 0) return <div className="flex h-[260px] items-center justify-center text-xs text-muted">No projects yet</div>;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={withData} dataKey="count" nameKey="status" innerRadius={55} outerRadius={85} paddingAngle={2} strokeWidth={0}>
          {withData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} labelFormatter={titleCase} formatter={(v: number, n: string) => [v, titleCase(n)]} />
        <Legend formatter={(v: string) => <span style={{ fontSize: 11, color: "#64748b" }}>{titleCase(v)}</span>} iconSize={8} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function ServiceBar({ data }: { data: { service: string; total: number }[] }) {
  if (data.length === 0) return <div className="flex h-[260px] items-center justify-center text-xs text-muted">No invoiced revenue yet</div>;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
        <YAxis type="category" dataKey="service" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} width={140} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`$${v.toLocaleString()}`, "Revenue"]} />
        <Bar dataKey="total" fill="#0ea5e9" radius={[0, 6, 6, 0]} barSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TeamBar({ data }: { data: { name: string; completed: number; active: number; overdue: number }[] }) {
  if (data.length === 0) return <div className="flex h-[260px] items-center justify-center text-xs text-muted">No task data yet</div>;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} width={30} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend formatter={(v: string) => <span style={{ fontSize: 11, color: "#64748b" }}>{titleCase(v)}</span>} iconSize={8} />
        <Bar dataKey="completed" stackId="a" fill="#16a34a" radius={[0, 0, 0, 0]} barSize={22} />
        <Bar dataKey="active" stackId="a" fill="#635BFF" barSize={22} />
        <Bar dataKey="overdue" stackId="a" fill="#ef4444" radius={[6, 6, 0, 0]} barSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
