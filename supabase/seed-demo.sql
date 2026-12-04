-- ============================================================================
-- Devlogicx CRM — OPTIONAL demo data
-- Apply manually (never auto-applied by scripts-migrate.mjs because it is
-- outside supabase/migrations/):
--   psql "$DATABASE_URL" -f supabase/seed-demo.sql
-- Safe to run once; references seeded services/clients by name.
-- ============================================================================

-- Client demo record (portal_user_id stays null; link a portal user in the app)
insert into public.clients (client_name, company_name, email, phone, website, country, city, industry, client_type, status)
values ('Sarah Mitchell', 'Northwind Retail Group', 'sarah@northwind.example', '+61 400 000 000', 'https://northwind.example', 'Australia', 'Sydney', 'Retail', 'business', 'active')
on conflict do nothing;

-- Leads
insert into public.leads (contact_person, company_name, email, phone, country, city, industry, service_id, source, estimated_budget, expected_value, priority, status)
select 'David Chen', 'BrightLabs', 'david@brightlabs.example', '+1 555 0100', 'United States', 'Austin', 'Technology', s.id, 'website', 8000, 12000, 'high', 'new'
from public.services s where s.name ilike '%custom web applications%'
on conflict do nothing;

insert into public.leads (contact_person, company_name, email, phone, country, city, industry, service_id, source, estimated_budget, expected_value, priority, status)
select 'Aisha Khan', 'Vellum Boutique', 'aisha@vellum.example', '+44 7000 000000', 'United Kingdom', 'London', 'E-commerce', s.id, 'instagram', 3000, 4500, 'medium', 'contacted'
from public.services s where s.name ilike '%shopify%'
on conflict do nothing;

-- Project for the demo client
insert into public.projects (name, client_id, service_id, description, project_manager_id, start_date, deadline, final_price, currency, status, priority, progress)
select 'Northwind Online Store Redesign', c.id, s.id, 'Full WooCommerce store redesign with speed optimisation.', null, current_date, current_date + 45, 9500, 'USD', 'in_progress', 'high', 35
from public.clients c, public.services s
where c.company_name = 'Northwind Retail Group' and s.name ilike '%woocommerce%'
on conflict do nothing;

-- Invoice for the demo project (draft)
insert into public.invoices (invoice_number, client_id, project_id, invoice_date, due_date, currency, subtotal, total, amount_paid, status, created_by)
select 'INV-DEMO-0001', p.client_id, p.id, current_date, current_date + 30, 'USD', 9500, 9500, 0, 'sent', null
from public.projects p where p.name = 'Northwind Online Store Redesign'
on conflict (invoice_number) do nothing;

insert into public.invoice_items (invoice_id, description, quantity, unit_price, line_total, position)
select i.id, 'WooCommerce store redesign — milestone 1 (50%)', 1, 4750, 4750, 0
from public.invoices i where i.invoice_number = 'INV-DEMO-0001'
on conflict do nothing;

insert into public.invoice_items (invoice_id, description, quantity, unit_price, line_total, position)
select i.id, 'Website speed optimisation package', 1, 4750, 4750, 1
from public.invoices i where i.invoice_number = 'INV-DEMO-0001'
on conflict do nothing;

-- Calendar event: follow-up for the BrightLabs lead
insert into public.calendar_events (title, type, description, start_at, lead_id)
select 'Follow-up call — BrightLabs', 'follow_up', 'Discuss proposal scope and budget.', now() + interval '2 days', l.id
from public.leads l where l.company_name = 'BrightLabs'
on conflict do nothing;
