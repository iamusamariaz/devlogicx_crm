-- ============================================================================
-- Devlogicx CRM — 0005: project comments
-- ============================================================================
create table public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  body text not null,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_project_comments_project on public.project_comments(project_id, created_at);

alter table public.project_comments enable row level security;

create policy project_comments_select on public.project_comments for select to authenticated
  using (
    public.is_staff()
    or exists (
      select 1 from public.projects p join public.clients c on c.id = p.client_id
      where p.id = project_id and c.portal_user_id = auth.uid()
    )
  );
create policy project_comments_write on public.project_comments for insert to authenticated
  with check (public.is_staff());
create policy project_comments_delete on public.project_comments for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());
