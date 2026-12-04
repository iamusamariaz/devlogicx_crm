-- ============================================================================
-- Devlogicx CRM — 0004: seed reference data
-- ============================================================================
insert into public.departments (name, description) values
  ('Development', 'Web, app and software engineering'),
  ('Design', 'UI/UX and creative design'),
  ('Marketing', 'SEO, ads and social media'),
  ('Sales', 'Business development and client acquisition'),
  ('Project Management', 'Delivery and coordination'),
  ('Administration', 'Operations and HR'),
  ('Finance', 'Accounting and payments')
on conflict (name) do nothing;

insert into public.services (name) values
  ('Website Design & Development'),
  ('WordPress Development'),
  ('WooCommerce Development'),
  ('Shopify Development'),
  ('Custom Web Applications'),
  ('PHP & Laravel Development'),
  ('Mobile App Development'),
  ('UI/UX Design'),
  ('Landing Page Design'),
  ('Website Maintenance'),
  ('Website Speed Optimization'),
  ('Technical SEO'),
  ('Search Engine Optimization'),
  ('Social Media Marketing'),
  ('Google Ads'),
  ('Meta Ads'),
  ('E-commerce Solutions'),
  ('Website Migration'),
  ('Website Redesign'),
  ('Custom Software Development')
on conflict (name) do nothing;

insert into public.currency_rates (code, rate_to_base) values
  ('USD', 1), ('EUR', 0.92), ('GBP', 0.79), ('AED', 3.67), ('PKR', 278), ('AUD', 1.52), ('CAD', 1.36)
on conflict (code) do nothing;

insert into public.expense_categories (name) values
  ('Salaries'), ('Software & Tools'), ('Hosting & Domains'), ('Marketing & Ads'),
  ('Office & Utilities'), ('Travel'), ('Contractors'), ('Taxes & Fees'), ('Other')
on conflict (name) do nothing;

insert into public.company_settings (
  id, company_name, default_currency, supported_currencies, tax_rate, tax_label,
  invoice_prefix, proposal_prefix, email_from_name
) values (
  1, 'Devlogicx', 'USD', '{USD,EUR,GBP,AED,PKR}', 0, 'Tax',
  'INV-', 'PROP-', 'Devlogicx'
) on conflict (id) do nothing;

insert into public.automation_rules (name, trigger, config) values
  ('Notify salesperson on new lead', 'lead.created', '{"notify":"assigned_to"}'),
  ('Stale lead follow-up reminder', 'lead.stale', '{"days":5}'),
  ('Notify PM on project creation', 'project.created', '{"notify":"project_manager"}'),
  ('Notify assignee on task assignment', 'task.assigned', '{"notify":"assigned_to"}'),
  ('Task deadline reminder', 'task.deadline_approaching', '{"days_before":1}'),
  ('Invoice overdue alert', 'invoice.overdue', '{"notify":["accountant","account_manager"]}'),
  ('Project completed notification', 'project.completed', '{"notify":["client","admin"]}'),
  ('Client onboarding checklist', 'client.created', '{"create_checklist":true}')
on conflict do nothing;
