-- ============================================================================
-- Devlogicx CRM — 0006: support ticket numbering (sequence + RPC)
-- ============================================================================

alter table public.company_settings
  add column if not exists next_ticket_seq integer not null default 0;

create or replace function public.next_ticket_number()
returns text
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  update public.company_settings
    set next_ticket_seq = next_ticket_seq + 1
    where id = 1
    returning 'TKT-' || lpad((next_ticket_seq)::text, 4, '0') into n;
  return coalesce(n, 'TKT-0001');
end $$;

grant execute on function public.next_ticket_number() to authenticated;
