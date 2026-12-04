-- ============================================================================
-- Devlogicx CRM — 0002: Row Level Security (server-side authorization)
-- All access is enforced at the database level. Frontend checks are cosmetic.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER, locked search_path)
-- ---------------------------------------------------------------------------
create or replace function public.app_role()
returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.has_any_role(roles public.user_role[])
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active and role = any(roles)
  )
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_any_role(array['super_admin','admin']::public.user_role[])
$$;

create function public.is_staff()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.app_role() is not null and public.app_role() <> 'client'
$$;

create or replace function public.my_client_id()
returns uuid
language sql stable security definer set search_path = public as $$
  select c.id from public.clients c where c.portal_user_id = auth.uid()
$$;

create or replace function public.can_manage_sales()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_any_role(array['super_admin','admin','sales_manager','sales_rep']::public.user_role[])
$$;

create or replace function public.can_manage_finance()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_any_role(array['super_admin','admin','accountant']::public.user_role[])
$$;

create or replace function public.can_manage_projects()
returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_any_role(array['super_admin','admin','project_manager']::public.user_role[])
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'departments','profiles','services','currency_rates','company_settings','activity_logs',
    'notifications','automation_rules','leads','lead_activities','clients','client_contacts',
    'client_activities','deals','proposals','proposal_items','projects','project_members',
    'project_milestones','tasks','task_checklist_items','task_comments','time_entries',
    'invoices','invoice_items','payments','expense_categories','expenses','calendar_events',
    'files','support_tickets','ticket_messages'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_staff on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_staff()
    or (public.app_role() = 'client' and role <> 'client')
  );
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
create policy profiles_insert_admin on public.profiles for insert to authenticated
  with check (public.is_admin());
create policy profiles_delete_admin on public.profiles for delete to authenticated
  using (public.app_role() = 'super_admin');

-- ---------------------------------------------------------------------------
-- Org reference tables
-- ---------------------------------------------------------------------------
create policy departments_read on public.departments for select to authenticated using (true);
create policy departments_write on public.departments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy services_read on public.services for select to authenticated using (true);
create policy services_write on public.services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy currency_read on public.currency_rates for select to authenticated using (true);
create policy currency_write on public.currency_rates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy settings_read_staff on public.company_settings for select to authenticated
  using (public.is_staff());
create policy settings_write_admin on public.company_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy automation_read_staff on public.automation_rules for select to authenticated
  using (public.is_staff());
create policy automation_write_admin on public.automation_rules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Notifications & audit
-- ---------------------------------------------------------------------------
create policy notifications_own on public.notifications for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy notifications_insert on public.notifications for insert to authenticated
  with check (user_id = auth.uid() or public.is_admin());
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy logs_insert on public.activity_logs for insert to authenticated
  with check (user_id = auth.uid() or user_id is null);
create policy logs_read_admin on public.activity_logs for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Leads (sales)
-- ---------------------------------------------------------------------------
create policy leads_select_staff on public.leads for select to authenticated
  using (public.is_staff());
create policy leads_write_sales on public.leads for insert to authenticated
  with check (public.can_manage_sales());
create policy leads_update_sales on public.leads for update to authenticated
  using (public.can_manage_sales() or public.app_role() = 'project_manager')
  with check (public.can_manage_sales() or public.app_role() = 'project_manager');
create policy leads_delete_admin on public.leads for delete to authenticated
  using (public.has_any_role(array['super_admin','admin','sales_manager']::public.user_role[]));

create policy lead_activities_staff on public.lead_activities for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------
create policy clients_select on public.clients for select to authenticated
  using (public.is_staff() or portal_user_id = auth.uid());
create policy clients_insert_sales on public.clients for insert to authenticated
  with check (public.can_manage_sales());
create policy clients_update_sales on public.clients for update to authenticated
  using (public.can_manage_sales()) with check (public.can_manage_sales());
create policy clients_delete_admin on public.clients for delete to authenticated
  using (public.has_any_role(array['super_admin','admin','sales_manager']::public.user_role[]));

create policy client_contacts_select on public.client_contacts for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy client_contacts_write on public.client_contacts for all to authenticated
  using (public.can_manage_sales()) with check (public.can_manage_sales());

create policy client_activities_select on public.client_activities for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy client_activities_write on public.client_activities for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Deals
-- ---------------------------------------------------------------------------
create policy deals_read_staff on public.deals for select to authenticated using (public.is_staff());
create policy deals_write_sales on public.deals for all to authenticated
  using (public.can_manage_sales()) with check (public.can_manage_sales());

-- ---------------------------------------------------------------------------
-- Proposals
-- ---------------------------------------------------------------------------
create policy proposals_select on public.proposals for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy proposals_write_sales on public.proposals for all to authenticated
  using (public.can_manage_sales()) with check (public.can_manage_sales());

create policy proposal_items_select on public.proposal_items for select to authenticated
  using (exists (
    select 1 from public.proposals p
    where p.id = proposal_id
      and (public.is_staff() or exists (
        select 1 from public.clients c where c.id = p.client_id and c.portal_user_id = auth.uid()))));
create policy proposal_items_write on public.proposal_items for all to authenticated
  using (public.can_manage_sales()) with check (public.can_manage_sales());

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------
create policy projects_select on public.projects for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy projects_insert on public.projects for insert to authenticated
  with check (public.can_manage_projects() or public.can_manage_sales());
create policy projects_update_staff on public.projects for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy projects_delete on public.projects for delete to authenticated
  using (public.can_manage_projects());

create policy project_members_select on public.project_members for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.projects p join public.clients c on c.id = p.client_id
    where p.id = project_id and c.portal_user_id = auth.uid()));
create policy project_members_write on public.project_members for all to authenticated
  using (public.can_manage_projects()) with check (public.can_manage_projects());

create policy milestones_select on public.project_milestones for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.projects p join public.clients c on c.id = p.client_id
    where p.id = project_id and c.portal_user_id = auth.uid()));
create policy milestones_write on public.project_milestones for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Tasks (internal only)
-- ---------------------------------------------------------------------------
create policy tasks_staff on public.tasks for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy checklist_staff on public.task_checklist_items for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy task_comments_staff on public.task_comments for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy time_entries_staff on public.time_entries for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Invoices & payments
-- ---------------------------------------------------------------------------
create policy invoices_select on public.invoices for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy invoices_write_finance on public.invoices for insert to authenticated
  with check (public.can_manage_finance());
create policy invoices_update_finance on public.invoices for update to authenticated
  using (public.can_manage_finance()) with check (public.can_manage_finance());
create policy invoices_delete_finance on public.invoices for delete to authenticated
  using (public.can_manage_finance());

create policy invoice_items_select on public.invoice_items for select to authenticated
  using (exists (
    select 1 from public.invoices i
    where i.id = invoice_id
      and (public.is_staff() or exists (
        select 1 from public.clients c where c.id = i.client_id and c.portal_user_id = auth.uid()))));
create policy invoice_items_write on public.invoice_items for all to authenticated
  using (public.can_manage_finance()) with check (public.can_manage_finance());

create policy payments_select on public.payments for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy payments_write_finance on public.payments for all to authenticated
  using (public.can_manage_finance()) with check (public.can_manage_finance());

-- ---------------------------------------------------------------------------
-- Expenses (finance only)
-- ---------------------------------------------------------------------------
create policy expense_categories_read on public.expense_categories for select to authenticated
  using (public.is_staff());
create policy expense_categories_write on public.expense_categories for all to authenticated
  using (public.can_manage_finance()) with check (public.can_manage_finance());
create policy expenses_finance on public.expenses for all to authenticated
  using (public.can_manage_finance()) with check (public.can_manage_finance());

-- ---------------------------------------------------------------------------
-- Calendar
-- ---------------------------------------------------------------------------
create policy events_select on public.calendar_events for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.clients c where c.id = client_id and c.portal_user_id = auth.uid()));
create policy events_write_staff on public.calendar_events for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Files
-- ---------------------------------------------------------------------------
create policy files_select on public.files for select to authenticated
  using (
    public.is_staff()
    or (visibility = 'client' and client_id = public.my_client_id())
  );
create policy files_write_staff on public.files for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Support tickets
-- ---------------------------------------------------------------------------
create policy tickets_select on public.support_tickets for select to authenticated
  using (public.is_staff() or client_id = public.my_client_id());
create policy tickets_insert on public.support_tickets for insert to authenticated
  with check (
    public.is_staff()
    or (client_id = public.my_client_id() and created_by = auth.uid())
  );
create policy tickets_update_staff on public.support_tickets for update to authenticated
  using (public.is_staff() or client_id = public.my_client_id())
  with check (public.is_staff() or client_id = public.my_client_id());
create policy tickets_delete_staff on public.support_tickets for delete to authenticated
  using (public.can_manage_projects() or public.is_admin());

create policy ticket_messages_select on public.ticket_messages for select to authenticated
  using (
    public.is_staff()
    or (is_internal = false and exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and t.client_id = public.my_client_id()))
  );
create policy ticket_messages_insert on public.ticket_messages for insert to authenticated
  with check (
    public.is_staff()
    or (is_internal = false and exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and t.client_id = public.my_client_id() and t.status not in ('closed')))
  );
create policy ticket_messages_update on public.ticket_messages for update to authenticated
  using (author_id = auth.uid() or public.is_admin())
  with check (author_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Number generation RPCs (atomic, service-side)
-- ---------------------------------------------------------------------------
create or replace function public.next_invoice_number()
returns text
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  update public.company_settings
    set next_invoice_seq = next_invoice_seq + 1
    where id = 1
    returning invoice_prefix || lpad((next_invoice_seq)::text, 4, '0') into n;
  return coalesce(n, 'INV-0001');
end $$;

create or replace function public.next_proposal_number()
returns text
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  update public.company_settings
    set next_proposal_seq = next_proposal_seq + 1
    where id = 1
    returning proposal_prefix || lpad((next_proposal_seq)::text, 4, '0') into n;
  return coalesce(n, 'PROP-0001');
end $$;

-- Allow authenticated staff to call the RPCs
grant execute on function public.next_invoice_number() to authenticated;
grant execute on function public.next_proposal_number() to authenticated;
