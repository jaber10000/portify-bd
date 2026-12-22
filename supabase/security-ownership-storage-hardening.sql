-- Portify BD security hardening (additive + re-runnable)
-- Run after schema.sql, role-based-portals-and-cloud-sync.sql,
-- resume-builder.sql, and repair-user-notifications.sql.
-- Does not drop, rename, or recreate application tables.

begin;

-- 1) Explicit owner indexes support the RLS predicates already used by the app.
create index if not exists portfolios_owner_updated_idx
  on public.portfolios(owner_id, updated_at desc);
create index if not exists resume_documents_owner_updated_idx
  on public.resume_documents(owner_id, updated_at desc);
create index if not exists user_notifications_user_created_idx
  on public.user_notifications(user_id, created_at desc);

-- 2) Enable RLS and enforce per-account ownership.
alter table public.profiles enable row level security;
alter table public.portfolios enable row level security;
alter table public.resume_documents enable row level security;
alter table public.user_notifications enable row level security;
alter table public.admin_notifications enable row level security;

-- Profiles: a user can read/update their own profile; admin visibility is
-- granted only through the existing database role helper. Users cannot promote themselves.
drop policy if exists "Profiles read own or admin" on public.profiles;
create policy "Profiles read own or admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.portify_is_admin());
drop policy if exists "Profiles insert own" on public.profiles;
create policy "Profiles insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid() and role = 'user');
drop policy if exists "Profiles update own" on public.profiles;
create policy "Profiles update own" on public.profiles
  for update to authenticated using (id = auth.uid())
  with check (id = auth.uid() and role = 'user');

-- Portfolios: private drafts are owner-only. Public pages can read published rows.
drop policy if exists "Owners manage portfolios" on public.portfolios;
create policy "Owners manage portfolios" on public.portfolios
  for all to authenticated using (owner_id = auth.uid())
  with check (owner_id = auth.uid());
drop policy if exists "Public read published portfolios" on public.portfolios;
create policy "Public read published portfolios" on public.portfolios
  for select to anon, authenticated using (status = 'published');

-- Resumes are always private and owner-scoped.
drop policy if exists "Owners manage own resumes" on public.resume_documents;
create policy "Owners manage own resumes" on public.resume_documents
  for all to authenticated using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Notifications: users may only read and update their own read state.
-- Inserts/deletes remain server-side (service_role) for admin announcement delivery.
drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications" on public.user_notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users mark own notifications read" on public.user_notifications;
create policy "Users mark own notifications read" on public.user_notifications
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Admin announcement history is never directly exposed to browser roles.
-- Existing admin API uses the server-only service role after checking configured admin email.
revoke all on public.admin_notifications from anon, authenticated;
grant all on public.admin_notifications to service_role;

-- 3) Least-privilege grants for application tables.
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.portfolios to authenticated;
grant select, insert, update, delete on public.resume_documents to authenticated;
grant select, update on public.user_notifications to authenticated;
grant all on public.profiles, public.portfolios, public.resume_documents,
  public.user_notifications, public.admin_notifications to service_role;

-- 4) Private user media bucket. Files must be stored under {auth.uid()}/...
-- Existing buckets are not modified or deleted.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portify-user-media', 'portify-user-media', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

drop policy if exists "Portify users read own media" on storage.objects;
create policy "Portify users read own media" on storage.objects
  for select to authenticated
  using (bucket_id = 'portify-user-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Portify users upload own media" on storage.objects;
create policy "Portify users upload own media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portify-user-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Portify users update own media" on storage.objects;
create policy "Portify users update own media" on storage.objects
  for update to authenticated
  using (bucket_id = 'portify-user-media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'portify-user-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Portify users delete own media" on storage.objects;
create policy "Portify users delete own media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'portify-user-media' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
notify pgrst, 'reload schema';
