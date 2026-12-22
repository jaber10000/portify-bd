-- Portify BD: cloud-backed Resume Builder documents
create table if not exists public.resume_documents (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'My Resume',
  template text not null default 'classic',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists resume_documents_owner_updated_idx
  on public.resume_documents(owner_id, updated_at desc);
alter table public.resume_documents enable row level security;
drop policy if exists "Owners manage own resumes" on public.resume_documents;
create policy "Owners manage own resumes" on public.resume_documents
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
grant select, insert, update, delete on public.resume_documents to authenticated;
notify pgrst, 'reload schema';
