import type { UserRole } from "./types";

export type Permission =
  | "leads.view" | "leads.manage"
  | "clients.view" | "clients.manage"
  | "deals.view" | "deals.manage"
  | "proposals.view" | "proposals.manage"
  | "projects.view" | "projects.manage"
  | "tasks.view" | "tasks.manage"
  | "invoices.view" | "invoices.manage"
  | "payments.manage"
  | "expenses.view" | "expenses.manage"
  | "team.view" | "team.manage"
  | "calendar.view" | "calendar.manage"
  | "files.view" | "files.manage"
  | "tickets.view" | "tickets.manage"
  | "reports.view"
  | "settings.manage"
  | "portal.access";

const STAFF: UserRole[] = ["super_admin","admin","sales_manager","sales_rep","project_manager","developer","designer","accountant"];

const MATRIX: Record<Permission, UserRole[]> = {
  "leads.view": [...STAFF],
  "leads.manage": ["super_admin","admin","sales_manager","sales_rep"],
  "clients.view": [...STAFF],
  "clients.manage": ["super_admin","admin","sales_manager","sales_rep"],
  "deals.view": ["super_admin","admin","sales_manager","sales_rep"],
  "deals.manage": ["super_admin","admin","sales_manager","sales_rep"],
  "proposals.view": [...STAFF],
  "proposals.manage": ["super_admin","admin","sales_manager","sales_rep"],
  "projects.view": [...STAFF],
  "projects.manage": ["super_admin","admin","project_manager","sales_manager"],
  "tasks.view": [...STAFF],
  "tasks.manage": ["super_admin","admin","project_manager"],
  "invoices.view": ["super_admin","admin","accountant","sales_manager","project_manager"],
  "invoices.manage": ["super_admin","admin","accountant"],
  "payments.manage": ["super_admin","admin","accountant"],
  "expenses.view": ["super_admin","admin","accountant"],
  "expenses.manage": ["super_admin","admin","accountant"],
  "team.view": [...STAFF],
  "team.manage": ["super_admin","admin"],
  "calendar.view": [...STAFF],
  "calendar.manage": [...STAFF],
  "files.view": [...STAFF],
  "files.manage": [...STAFF],
  "tickets.view": [...STAFF, "client"],
  "tickets.manage": [...STAFF],
  "reports.view": ["super_admin","admin","sales_manager","project_manager","accountant"],
  "settings.manage": ["super_admin","admin"],
  "portal.access": ["client"],
};

export function can(role: UserRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === "super_admin") return true;
  return MATRIX[permission].includes(role);
}

export function isStaff(role: UserRole | null | undefined): boolean {
  return !!role && role !== "client";
}

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  sales_manager: "Sales Manager",
  sales_rep: "Sales Representative",
  project_manager: "Project Manager",
  developer: "Developer",
  designer: "Designer",
  accountant: "Accountant",
  client: "Client",
};
