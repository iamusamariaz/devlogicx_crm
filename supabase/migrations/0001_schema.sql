-- ============================================================================
-- Devlogicx CRM — 0001: schema (enums, tables, indexes, triggers)
-- PostgreSQL 15+ (Supabase)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum (
  'super_admin','admin','sales_manager','sales_rep','project_manager',
  'developer','designer','accountant','client'
);

create type public.lead_status as enum (
  'new','contacted','qualified','proposal_sent','negotiation','won','lost','on_hold'
);
create type public.priority_level as enum ('low','medium','high','urgent');
create type public.client_type as enum ('individual','business','agency','enterprise','startup');
create type public.client_status as enum ('active','inactive','archived');
create type public.project_status as enum (
  'not_started','planning','in_progress','client_review','revision','on_hold','completed','cancelled'
);
create type public.task_status as enum ('todo','in_progress','in_review','completed','blocked');
create type public.proposal_status as enum ('draft','sent','viewed','accepted','rejected','expired');
create type public.invoice_status as enum ('draft','sent','partially_paid','paid','overdue','cancelled');
create type public.payment_method as enum ('bank_transfer','paypal','stripe','wise','payoneer','cash','other');
create type public.ticket_status as enum ('open','in_progress','waiting_client','resolved','closed');
create type public.activity_type as enum (
  'call','email','whatsapp','meeting','note','follow_up','status_change','file','system'
);
create type public.event_type as enum (
  'follow_up','meeting','deadline','task_due','proposal_expiry','invoice_due','other'
);
create type public.employment_status as enum ('active','probation','on_leave','terminated');
create type public.file_visibility as enum ('internal','client');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Core org tables
-- ---------------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  avatar_url text,
  role public.user_role not null default 'developer',
  phone text,
  job_title text,
  department_id uuid references public.departments(id) on delete set null,
  skills text[] not null default '{}',
  joined_at date default current_date,
  employment_status public.employment_status not null default 'active',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_profiles_role on public.profiles(role);
create index idx_profiles_department on public.profiles(department_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.currency_rates (
  code text primary key,
  rate_to_base numeric not null default 1,
  updated_at timestamptz not null default now()
);

create table public.company_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null default 'Devlogicx',
  logo_url text,
  primary_color text not null default '#635BFF',
  default_currency text not null default 'USD',
  supported_currencies text[] not null default '{USD}',
  tax_rate numeric not null default 0,
  tax_label text not null default 'Tax',
  invoice_prefix text not null default 'INV-',
  proposal_prefix text not null default 'PROP-',
  next_invoice_seq int not null default 1,
  next_proposal_seq int not null default 1,
  email_from_name text,
  email_from_address text,
  notification_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index idx_activity_logs_entity on public.activity_logs(entity_type, entity_id);
create index idx_activity_logs_user on public.activity_logs(user_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  type text not null default 'info',
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_notifications_user on public.notifications(user_id, read, created_at desc);

create table public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trigger text not null,
  config jsonb not null default '{}'::jsonb,
  is_enabled boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Sales: leads, clients, deals
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  contact_person text not null,
  company_name text,
  email text,
  phone text,
  whatsapp text,
  website_url text,
  country text,
  city text,
  industry text,
  service_id uuid references public.services(id) on delete set null,
  source text not null default 'other',
  estimated_budget numeric,
  expected_value numeric,
  priority public.priority_level not null default 'medium',
  status public.lead_status not null default 'new',
  assigned_to uuid references public.profiles(id) on delete set null,
  next_follow_up date,
  notes text,
  converted_client_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_leads_status on public.leads(status);
create index idx_leads_assigned on public.leads(assigned_to);
create index idx_leads_followup on public.leads(next_follow_up) where next_follow_up is not null;
create index idx_leads_email on public.leads(lower(email)) where email is not null;

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  type public.activity_type not null default 'note',
  subject text,
  description text,
  activity_date timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_lead_activities_lead on public.lead_activities(lead_id, activity_date desc);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company_name text,
  email text not null,
  phone text,
  whatsapp text,
  website text,
  country text,
  city text,
  billing_address text,
  registration_details text,
  industry text,
  client_type public.client_type not null default 'business',
  status public.client_status not null default 'active',
  account_manager_id uuid references public.profiles(id) on delete set null,
  portal_user_id uuid references auth.users(id) on delete set null,
  client_since date not null default current_date,
  notes text,
  lead_id uuid references public.leads(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_clients_status on public.clients(status);
create index idx_clients_manager on public.clients(account_manager_id);
create index idx_clients_portal_user on public.clients(portal_user_id);

create table public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  position text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_client_contacts_client on public.client_contacts(client_id);

create table public.client_activities (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  type public.activity_type not null default 'note',
  subject text,
  description text,
  activity_date timestamptz not null default now(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_client_activities_client on public.client_activities(client_id, activity_date desc);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_id uuid references public.clients(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  value numeric not null default 0,
  currency text not null default 'USD',
  stage public.lead_status not null default 'qualified',
  probability int not null default 50 check (probability between 0 and 100),
  expected_close_date date,
  assigned_to uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_deals_stage on public.deals(stage);

-- ---------------------------------------------------------------------------
-- Proposals
-- ---------------------------------------------------------------------------
create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  proposal_number text not null unique,
  title text not null,
  client_id uuid references public.clients(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  services text,
  scope_of_work text,
  deliverables text,
  timeline_text text,
  payment_terms text,
  valid_until date,
  terms text,
  status public.proposal_status not null default 'draft',
  created_by uuid references public.profiles(id) on delete set null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_proposals_status on public.proposals(status);
create index idx_proposals_client on public.proposals(client_id);

create table public.proposal_items (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.proposals(id) on delete cascade,
  description text not null,
  quantity numeric not null default 1,
  unit_price numeric not null default 0,
  total numeric generated always as (quantity * unit_price) stored,
  position int not null default 0
);
create index idx_proposal_items_proposal on public.proposal_items(proposal_id, position);

-- ---------------------------------------------------------------------------
-- Projects, tasks, time
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  client_id uuid not null references public.clients(id) on delete cascade,
  description text,
  service_id uuid references public.services(id) on delete set null,
  project_manager_id uuid references public.profiles(id) on delete set null,
  start_date date,
  deadline date,
  completed_at date,
  estimated_budget numeric,
  final_price numeric not null default 0,
  currency text not null default 'USD',
  status public.project_status not null default 'not_started',
  priority public.priority_level not null default 'medium',
  progress int not null default 0 check (progress between 0 and 100),
  notes text,
  proposal_id uuid references public.proposals(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_projects_client on public.projects(client_id);
create index idx_projects_status on public.projects(status);
create index idx_projects_manager on public.projects(project_manager_id);
create index idx_projects_deadline on public.projects(deadline) where deadline is not null;

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_on_project text,
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index idx_project_members_user on public.project_members(user_id);

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  due_date date,
  completed_at date,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index idx_milestones_project on public.project_milestones(project_id, position);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  project_id uuid references public.projects(id) on delete cascade,
  milestone_id uuid references public.project_milestones(id) on delete set null,
  parent_task_id uuid references public.tasks(id) on delete cascade,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  priority public.priority_level not null default 'medium',
  status public.task_status not null default 'todo',
  start_date date,
  due_date date,
  estimated_hours numeric,
  actual_hours numeric,
  recurrence text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tasks_project on public.tasks(project_id);
create index idx_tasks_assignee on public.tasks(assigned_to);
create index idx_tasks_status on public.tasks(status);
create index idx_tasks_due on public.tasks(due_date) where due_date is not null;

create table public.task_checklist_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  label text not null,
  done boolean not null default false,
  position int not null default 0
);
create index idx_checklist_task on public.task_checklist_items(task_id, position);

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  body text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_task_comments_task on public.task_comments(task_id, created_at);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  minutes int not null default 0,
  note text,
  created_at timestamptz not null default now()
);
create index idx_time_entries_user on public.time_entries(user_id, started_at desc);
create index idx_time_entries_task on public.time_entries(task_id);

-- ---------------------------------------------------------------------------
-- Finance: invoices, payments, expenses
-- ---------------------------------------------------------------------------
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  client_id uuid not null references public.clients(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  invoice_date date not null default current_date,
  due_date date,
  currency text not null default 'USD',
  discount numeric not null default 0,
  tax_rate numeric not null default 0,
  subtotal numeric not null default 0,
  total numeric not null default 0,
  amount_paid numeric not null default 0,
  status public.invoice_status not null default 'draft',
  notes text,
  terms text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_invoices_client on public.invoices(client_id);
create index idx_invoices_status on public.invoices(status);
create index idx_invoices_due on public.invoices(due_date) where due_date is not null;

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity numeric not null default 1,
  unit_price numeric not null default 0,
  total numeric generated always as (quantity * unit_price) stored,
  position int not null default 0
);
create index idx_invoice_items_invoice on public.invoice_items(invoice_id, position);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  amount numeric not null check (amount > 0),
  currency text not null default 'USD',
  exchange_rate numeric not null default 1,
  method public.payment_method not null default 'bank_transfer',
  paid_at date not null default current_date,
  reference text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_payments_invoice on public.payments(invoice_id);
create index idx_payments_client on public.payments(client_id, paid_at desc);

create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category_id uuid references public.expense_categories(id) on delete set null,
  amount numeric not null check (amount > 0),
  currency text not null default 'USD',
  exchange_rate numeric not null default 1,
  expense_date date not null default current_date,
  method public.payment_method not null default 'cash',
  vendor text,
  project_id uuid references public.projects(id) on delete set null,
  receipt_path text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_expenses_date on public.expenses(expense_date desc);
create index idx_expenses_project on public.expenses(project_id);

-- ---------------------------------------------------------------------------
-- Calendar, files, support
-- ---------------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type public.event_type not null default 'other',
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  assigned_to uuid references public.profiles(id) on delete set null,
  client_id uuid references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_events_start on public.calendar_events(start_at);
create index idx_events_assignee on public.calendar_events(assigned_to, start_at);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  subject text not null,
  description text,
  category text,
  priority public.priority_level not null default 'medium',
  status public.ticket_status not null default 'open',
  assigned_to uuid references public.profiles(id) on delete set null,
  first_response_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tickets_client on public.support_tickets(client_id);
create index idx_tickets_status on public.support_tickets(status);

create table public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  body text not null,
  is_internal boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_ticket_messages_ticket on public.ticket_messages(ticket_id, created_at);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  storage_path text not null,
  size_bytes bigint,
  mime_type text,
  description text,
  visibility public.file_visibility not null default 'internal',
  client_id uuid references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete cascade,
  ticket_id uuid references public.support_tickets(id) on delete cascade,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_files_client on public.files(client_id, created_at desc);
create index idx_files_project on public.files(project_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'departments','profiles','services','company_settings','automation_rules','leads','clients',
    'deals','proposals','projects','tasks','invoices','expenses','calendar_events',
    'support_tickets','currency_rates'
  ]
  loop
    execute format('create trigger trg_%s_updated before update on public.%I
      for each row execute function public.set_updated_at();', t, t);
  end loop;
end $$;
