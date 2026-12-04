import type { Permission } from "@/lib/rbac";

export interface NavItem {
  label: string;
  href: string;
  icon: string;
  permission: Permission;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard", permission: "team.view" }],
  },
  {
    title: "Sales",
    items: [
      { label: "Leads", href: "/leads", icon: "Users", permission: "leads.view" },
      { label: "Clients", href: "/clients", icon: "Building2", permission: "clients.view" },
      { label: "Proposals", href: "/proposals", icon: "FileText", permission: "proposals.view" },
    ],
  },
  {
    title: "Work",
    items: [
      { label: "Projects", href: "/projects", icon: "FolderKanban", permission: "projects.view" },
      { label: "Tasks", href: "/tasks", icon: "CheckSquare", permission: "tasks.view" },
      { label: "Calendar", href: "/calendar", icon: "Calendar", permission: "calendar.view" },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Invoices", href: "/invoices", icon: "Receipt", permission: "invoices.view" },
      { label: "Expenses", href: "/expenses", icon: "Wallet", permission: "expenses.view" },
    ],
  },
  {
    title: "Organization",
    items: [
      { label: "Team", href: "/team", icon: "Contact", permission: "team.view" },
      { label: "Files", href: "/files", icon: "FolderOpen", permission: "files.view" },
      { label: "Tickets", href: "/tickets", icon: "LifeBuoy", permission: "tickets.view" },
      { label: "Reports", href: "/reports", icon: "BarChart3", permission: "reports.view" },
    ],
  },
  {
    title: "System",
    items: [{ label: "Settings", href: "/settings", icon: "Settings", permission: "settings.manage" }],
  },
];
