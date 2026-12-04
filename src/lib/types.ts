export type UserRole =
  | "super_admin" | "admin" | "sales_manager" | "sales_rep" | "project_manager"
  | "developer" | "designer" | "accountant" | "client";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
  phone: string | null;
  job_title: string | null;
  department_id: string | null;
  skills: string[];
  joined_at: string | null;
  employment_status: "active" | "probation" | "on_leave" | "terminated";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Department { id: string; name: string; description: string | null; }
export interface Service { id: string; name: string; description: string | null; is_active: boolean; }

export interface Lead {
  id: string;
  contact_person: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  website_url: string | null;
  country: string | null;
  city: string | null;
  industry: string | null;
  service_id: string | null;
  source: string;
  estimated_budget: number | null;
  expected_value: number | null;
  priority: "low" | "medium" | "high" | "urgent";
  status: "new" | "contacted" | "qualified" | "proposal_sent" | "negotiation" | "won" | "lost" | "on_hold";
  assigned_to: string | null;
  next_follow_up: string | null;
  notes: string | null;
  converted_client_id: string | null;
  created_at: string;
  updated_at: string;
  service?: { name: string } | null;
  assigned_profile?: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  type: "call" | "email" | "whatsapp" | "meeting" | "note" | "follow_up" | "status_change" | "file" | "system";
  subject: string | null;
  description: string | null;
  activity_date: string;
  created_by: string | null;
  profiles?: Pick<Profile, "full_name"> | null;
}

export interface Client {
  id: string;
  name: string;
  company_name: string | null;
  email: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  country: string | null;
  city: string | null;
  billing_address: string | null;
  registration_details: string | null;
  industry: string | null;
  client_type: "individual" | "business" | "agency" | "enterprise" | "startup";
  status: "active" | "inactive" | "archived";
  account_manager_id: string | null;
  portal_user_id: string | null;
  client_since: string;
  notes: string | null;
  lead_id: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  client_id: string;
  description: string | null;
  service_id: string | null;
  project_manager_id: string | null;
  start_date: string | null;
  deadline: string | null;
  completed_at: string | null;
  estimated_budget: number | null;
  final_price: number;
  currency: string;
  status: "not_started" | "planning" | "in_progress" | "client_review" | "revision" | "on_hold" | "completed" | "cancelled";
  priority: "low" | "medium" | "high" | "urgent";
  progress: number;
  notes: string | null;
  created_at: string;
  clients?: { name: string } | null;
  services?: { name: string } | null;
  profiles?: Pick<Profile, "full_name"> | null;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  project_id: string | null;
  parent_task_id: string | null;
  assigned_to: string | null;
  created_by: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  status: "todo" | "in_progress" | "in_review" | "completed" | "blocked";
  start_date: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  recurrence: string | null;
  created_at: string;
  projects?: { name: string } | null;
  profiles?: Pick<Profile, "full_name" | "avatar_url"> | null;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  client_id: string;
  project_id: string | null;
  invoice_date: string;
  due_date: string | null;
  currency: string;
  discount: number;
  tax_rate: number;
  subtotal: number;
  total: number;
  amount_paid: number;
  status: "draft" | "sent" | "partially_paid" | "paid" | "overdue" | "cancelled";
  notes: string | null;
  terms: string | null;
  created_at: string;
  clients?: { name: string } | null;
  projects?: { name: string } | null;
  invoice_items?: InvoiceItem[];
}

export interface InvoiceItem {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Proposal {
  id: string;
  proposal_number: string;
  title: string;
  client_id: string | null;
  lead_id: string | null;
  services: string | null;
  scope_of_work: string | null;
  deliverables: string | null;
  timeline_text: string | null;
  payment_terms: string | null;
  valid_until: string | null;
  terms: string | null;
  status: "draft" | "sent" | "viewed" | "accepted" | "rejected" | "expired";
  created_at: string;
  clients?: { name: string } | null;
  leads?: { contact_person: string; company_name: string | null } | null;
  proposal_items?: ProposalItem[];
}

export interface ProposalItem {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface Expense {
  id: string;
  title: string;
  category_id: string | null;
  amount: number;
  currency: string;
  exchange_rate: number;
  expense_date: string;
  method: string;
  vendor: string | null;
  project_id: string | null;
  receipt_path: string | null;
  notes: string | null;
  expense_categories?: { name: string } | null;
  projects?: { name: string } | null;
}

export interface Ticket {
  id: string;
  ticket_number: string;
  client_id: string;
  project_id: string | null;
  subject: string;
  description: string | null;
  category: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "waiting_client" | "resolved" | "closed";
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  clients?: { name: string } | null;
  profiles?: Pick<Profile, "full_name"> | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: "follow_up" | "meeting" | "deadline" | "task_due" | "proposal_expiry" | "invoice_due" | "other";
  description: string | null;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  assigned_to: string | null;
  client_id: string | null;
  project_id: string | null;
  lead_id: string | null;
}

export interface FileRecord {
  id: string;
  name: string;
  storage_path: string;
  size_bytes: number | null;
  mime_type: string | null;
  description: string | null;
  visibility: "internal" | "client";
  client_id: string | null;
  project_id: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string;
  link: string | null;
  read: boolean;
  created_at: string;
}

export interface CompanySettings {
  id: number;
  company_name: string;
  logo_url: string | null;
  primary_color: string;
  default_currency: string;
  supported_currencies: string[];
  tax_rate: number;
  tax_label: string;
  invoice_prefix: string;
  proposal_prefix: string;
  email_from_name: string | null;
  email_from_address: string | null;
  notification_prefs: Record<string, unknown>;
}

export const LEAD_STATUSES = ["new","contacted","qualified","proposal_sent","negotiation","won","lost","on_hold"] as const;
export const LEAD_SOURCES = ["website","google","linkedin","facebook","instagram","fiverr","upwork","referral","cold_calling","cold_email","whatsapp","other"] as const;
export const PROJECT_STATUSES = ["not_started","planning","in_progress","client_review","revision","on_hold","completed","cancelled"] as const;
export const TASK_STATUSES = ["todo","in_progress","in_review","completed","blocked"] as const;
export const PRIORITIES = ["low","medium","high","urgent"] as const;
export const INVOICE_STATUSES = ["draft","sent","partially_paid","paid","overdue","cancelled"] as const;
export const PROPOSAL_STATUSES = ["draft","sent","viewed","accepted","rejected","expired"] as const;
export const TICKET_STATUSES = ["open","in_progress","waiting_client","resolved","closed"] as const;
export const PAYMENT_METHODS = ["bank_transfer","paypal","stripe","wise","payoneer","cash","other"] as const;
export const CLIENT_TYPES = ["individual","business","agency","enterprise","startup"] as const;
