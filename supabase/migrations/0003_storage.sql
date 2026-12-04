-- ============================================================================
-- Devlogicx CRM — 0003: private storage bucket + storage policies
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('crm-files', 'crm-files', false, 52428800, null)
on conflict (id) do nothing;

-- Staff: full access to crm-files
create policy files_staff_all on storage.objects for all to authenticated
  using (
    bucket_id = 'crm-files'
    and public.is_staff()
  )
  with check (
    bucket_id = 'crm-files'
    and public.is_staff()
  );

-- Clients: read + upload only inside their own folder: clients/<client-id>/...
create policy files_client_read on storage.objects for select to authenticated
  using (
    bucket_id = 'crm-files'
    and (storage.foldername(name))[1] = 'clients'
    and (storage.foldername(name))[2] = public.my_client_id()::text
  );

create policy files_client_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'crm-files'
    and (storage.foldername(name))[1] = 'clients'
    and (storage.foldername(name))[2] = public.my_client_id()::text
  );
