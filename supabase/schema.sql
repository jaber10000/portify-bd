-- Portify BD production data foundation. Review before running in Supabase SQL Editor.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  bio text not null default '',
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.portfolios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'My Portfolio',
  slug text unique,
  custom_domain text unique,
  status text not null default 'draft' check (status in ('draft','published','unpublished')),
  theme text not null default 'minimal',
  data jsonb not null default '{}'::jsonb,
  seo_title text, seo_description text, og_image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create table if not exists public.portfolio_views (
  id bigint generated always as identity primary key,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  viewed_at timestamptz not null default now()
);
create table if not exists public.portfolio_downloads (
  id bigint generated always as identity primary key,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  downloaded_at timestamptz not null default now(),
  format text not null default 'pdf' check (format in ('pdf','print'))
);

create table if not exists public.portfolio_messages (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  sender_name text not null, sender_email text not null, message text not null,
  created_at timestamptz not null default now(), read_at timestamptz
);
alter table public.profiles enable row level security;
alter table public.portfolios enable row level security;
alter table public.portfolio_views enable row level security;
alter table public.portfolio_downloads enable row level security;
alter table public.portfolio_messages enable row level security;
create or replace function public.portify_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
drop policy if exists "Profiles read own or admin" on public.profiles;
create policy "Profiles read own or admin" on public.profiles for select to authenticated
using (auth.uid() = id or public.portify_is_admin());
drop policy if exists "Profiles update own" on public.profiles;
create policy "Profiles update own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id and role = 'user');
drop policy if exists "Profiles insert own" on public.profiles;
create policy "Profiles insert own" on public.profiles for insert to authenticated with check (auth.uid() = id and role = 'user');
drop policy if exists "Owners manage portfolios" on public.portfolios;
create policy "Owners manage portfolios" on public.portfolios for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "Public read published portfolios" on public.portfolios;
create policy "Public read published portfolios" on public.portfolios for select to anon, authenticated using (status = 'published');
drop policy if exists "Owners read portfolio views" on public.portfolio_views;
create policy "Owners read portfolio views" on public.portfolio_views for select to authenticated using (exists (select 1 from public.portfolios p where p.id = portfolio_id and p.owner_id = auth.uid()));
drop policy if exists "Public insert portfolio views" on public.portfolio_views;
create policy "Public insert portfolio views" on public.portfolio_views for insert to anon, authenticated with check (exists (select 1 from public.portfolios p where p.id = portfolio_id and p.status = 'published'));
drop policy if exists "Owners read messages" on public.portfolio_messages;
create policy "Owners read messages" on public.portfolio_messages for select to authenticated using (exists (select 1 from public.portfolios p where p.id = portfolio_id and p.owner_id = auth.uid()));
drop policy if exists "Public send message" on public.portfolio_messages;
create policy "Public send message" on public.portfolio_messages for insert to anon, authenticated with check (exists (select 1 from public.portfolios p where p.id = portfolio_id and p.status = 'published'));
create index if not exists portfolios_owner_id_idx on public.portfolios(owner_id);
create index if not exists portfolios_slug_idx on public.portfolios(slug);
create index if not exists portfolio_views_portfolio_id_idx on public.portfolio_views(portfolio_id);
create index if not exists portfolio_downloads_portfolio_id_idx on public.portfolio_downloads(portfolio_id);
create index if not exists portfolio_downloads_owner_id_idx on public.portfolio_downloads(owner_id);
create index if not exists portfolio_messages_portfolio_id_idx on public.portfolio_messages(portfolio_id);
-- Admin user management uses the Supabase Auth Admin API from a server-only route; never expose service_role to the browser.

-- Public portfolio media bucket. Store only images intended for public portfolio display here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "Authenticated users upload own portfolio media" on storage.objects;
create policy "Authenticated users upload own portfolio media" on storage.objects for insert to authenticated
with check (bucket_id = 'portfolio-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Owners update own portfolio media" on storage.objects;
create policy "Owners update own portfolio media" on storage.objects for update to authenticated
using (bucket_id = 'portfolio-media' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'portfolio-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Owners delete own portfolio media" on storage.objects;
create policy "Owners delete own portfolio media" on storage.objects for delete to authenticated
using (bucket_id = 'portfolio-media' and (storage.foldername(name))[1] = auth.uid()::text);


-- Phase 5–8 extensions: moderation, verification, activity and theme catalogue.
create table if not exists public.portfolio_reports (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  reporter_id uuid references auth.users(id) on delete set null,
  reason text not null,
  details text not null default '',
  status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create table if not exists public.student_verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid references public.portfolios(id) on delete cascade,
  institution text not null default '',
  evidence_url text,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create table if not exists public.user_activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  portfolio_id uuid references public.portfolios(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.portify_themes (
  id text primary key,
  name text not null,
  description text not null default '',
  config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.portfolio_reports enable row level security;
alter table public.student_verification_requests enable row level security;
alter table public.user_activity enable row level security;
alter table public.portify_themes enable row level security;
drop policy if exists "Authenticated users report published portfolio" on public.portfolio_reports;
create policy "Authenticated users report published portfolio" on public.portfolio_reports for insert to authenticated
with check (reporter_id = auth.uid() and exists (select 1 from public.portfolios p where p.id = portfolio_id and p.status = 'published'));
drop policy if exists "Admins manage portfolio reports" on public.portfolio_reports;
create policy "Admins manage portfolio reports" on public.portfolio_reports for all to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
drop policy if exists "Users submit own verification request" on public.student_verification_requests;
create policy "Users submit own verification request" on public.student_verification_requests for insert to authenticated
with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "Users read own verification request" on public.student_verification_requests;
create policy "Users read own verification request" on public.student_verification_requests for select to authenticated
using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
drop policy if exists "Admins review verification requests" on public.student_verification_requests;
create policy "Admins review verification requests" on public.student_verification_requests for update to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
drop policy if exists "Users manage own activity" on public.user_activity;
create policy "Users manage own activity" on public.user_activity for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Public read active themes" on public.portify_themes;
create policy "Public read active themes" on public.portify_themes for select to anon, authenticated using (active = true);
drop policy if exists "Admins manage themes" on public.portify_themes;
create policy "Admins manage themes" on public.portify_themes for all to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
create index if not exists portfolio_reports_status_idx on public.portfolio_reports(status, created_at desc);
create index if not exists verification_requests_status_idx on public.student_verification_requests(status, created_at desc);
create index if not exists user_activity_user_created_idx on public.user_activity(user_id, created_at desc);
create index if not exists portfolios_data_gin_idx on public.portfolios using gin(data);

-- Keep a profile row for every Supabase Auth user so admin metrics can count registrations.
create or replace function public.handle_new_portify_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_portify_profile on auth.users;
create trigger on_auth_user_created_portify_profile
after insert on auth.users
for each row execute procedure public.handle_new_portify_user();

-- Backfill profile rows for accounts that existed before this trigger was installed.
insert into public.profiles (id, full_name, created_at)
select id, coalesce(raw_user_meta_data ->> 'full_name', ''), created_at
from auth.users
on conflict (id) do nothing;


-- Refresh PostgREST so newly created tables are visible to the Supabase API.
drop policy if exists "Owners read portfolio downloads" on public.portfolio_downloads;
create policy "Owners read portfolio downloads" on public.portfolio_downloads for select to authenticated using (owner_id = auth.uid());

notify pgrst, 'reload schema';
