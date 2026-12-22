-- PORTIFY BD: ONE-TIME / RE-RUNNABLE ADMIN PORTAL DATABASE INSTALLER
-- Run this entire file in Supabase SQL Editor for the SAME project as .env.local.
-- Order: core tables -> cloud sync/RLS/profile backfill -> admin management tables.
-- This script does not migrate browser localStorage history into the database.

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


-- ===== ADMIN CONTROL CENTER =====




-- Portify BD Admin Control Center — additive, re-runnable migration.
-- Run in Supabase Dashboard > SQL Editor. Review before production use.

-- Core moderation/activity/theme tables are included so this migration also works
-- when the project was initialized with the lightweight analytics repair script.
create table if not exists public.portify_themes (
 id text primary key, name text not null, description text not null default '',
 config jsonb not null default '{}'::jsonb, active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.portfolio_reports (
 id uuid primary key default gen_random_uuid(), portfolio_id uuid not null references public.portfolios(id) on delete cascade,
 reporter_id uuid references auth.users(id) on delete set null, reason text not null, details text not null default '',
 status text not null default 'pending' check(status in ('pending','reviewing','resolved','dismissed')),
 created_at timestamptz not null default now(), reviewed_at timestamptz
);
create table if not exists public.student_verification_requests (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 portfolio_id uuid references public.portfolios(id) on delete set null, institution text not null default '',
 evidence_url text, status text not null default 'pending' check(status in ('pending','verified','rejected')),
 created_at timestamptz not null default now(), reviewed_at timestamptz
);
create table if not exists public.user_activity (
 id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade,
 action text not null, portfolio_id uuid references public.portfolios(id) on delete set null, created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.portfolios add column if not exists is_featured boolean not null default false;
alter table public.portify_themes add column if not exists category text not null default 'General';
alter table public.portify_themes add column if not exists tier text not null default 'free' check (tier in ('free','premium'));
alter table public.portify_themes add column if not exists preview_url text;
alter table public.portfolio_reports add column if not exists review_notes text not null default '';
alter table public.student_verification_requests add column if not exists review_notes text not null default '';

create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings(id,config) values (1,
 '{"siteName":"Portify BD","maintenanceMode":false,"registrationEnabled":true,"defaultTheme":"minimal","publicShowcaseEnabled":true,"maxPortfoliosPerUser":5,"allowedFileTypes":["image/jpeg","image/png","image/webp","application/pdf"],"maxUploadSizeMb":5,"announcement":"","termsContent":"","privacyContent":""}'::jsonb
) on conflict (id) do nothing;

create table if not exists public.admin_notifications (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 body text not null,
 channel text not null default 'in_app',
 status text not null default 'published' check(status in ('draft','published','archived')),
 created_at timestamptz not null default now()
);
create table if not exists public.user_notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null,
 body text not null,
 created_at timestamptz not null default now(),
 read_at timestamptz
);

create table if not exists public.user_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid references auth.users(id) on delete set null,
 reported_user_id uuid references auth.users(id) on delete cascade,
 reason text not null,
 details text not null default '',
 status text not null default 'pending' check(status in ('pending','reviewing','resolved','dismissed')),
 review_notes text not null default '',
 created_at timestamptz not null default now(),
 reviewed_at timestamptz
);

create table if not exists public.admin_audit_log (
 id bigint generated always as identity primary key,
 admin_email text not null,
 action text not null,
 target_type text not null default '',
 target_id text not null default '',
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

create index if not exists admin_notifications_created_idx on public.admin_notifications(created_at desc);
create index if not exists user_notifications_user_created_idx on public.user_notifications(user_id,created_at desc);
drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications" on public.user_notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists "Users mark own notifications read" on public.user_notifications;
create policy "Users mark own notifications read" on public.user_notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create index if not exists user_reports_status_idx on public.user_reports(status,created_at desc);
create index if not exists admin_audit_created_idx on public.admin_audit_log(created_at desc);

alter table public.platform_settings enable row level security;
alter table public.admin_notifications enable row level security;
alter table public.user_notifications enable row level security;
alter table public.user_reports enable row level security;
alter table public.admin_audit_log enable row level security;

-- Server-side service_role routes access these tables. No browser role gets admin write access.
grant usage on schema public to service_role;
grant all on public.platform_settings to service_role;
grant all on public.admin_notifications to service_role;
grant all on public.user_notifications to service_role;
grant select, update on public.user_notifications to authenticated;
grant all on public.user_reports to service_role;
grant all on public.admin_audit_log to service_role;
grant all on public.portify_themes to service_role;
grant all on public.portfolio_reports to service_role;
grant all on public.student_verification_requests to service_role;
grant insert on public.portfolio_reports to authenticated;
grant insert on public.student_verification_requests to authenticated;
grant insert on public.user_reports to authenticated;
grant insert, select on public.user_activity to authenticated;
grant select on public.portify_themes to anon, authenticated;


create or replace function public.portify_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
alter table public.portfolio_reports enable row level security;
alter table public.student_verification_requests enable row level security;
alter table public.user_activity enable row level security;
alter table public.portify_themes enable row level security;
drop policy if exists "Users report published portfolios" on public.portfolio_reports;
create policy "Users report published portfolios" on public.portfolio_reports for insert to authenticated
with check (reporter_id=auth.uid() and exists(select 1 from public.portfolios p where p.id=portfolio_id and p.status='published'));
drop policy if exists "Users submit verification" on public.student_verification_requests;
create policy "Users submit verification" on public.student_verification_requests for insert to authenticated
with check (user_id=auth.uid() and status='pending');
drop policy if exists "Users read own verification" on public.student_verification_requests;
create policy "Users read own verification" on public.student_verification_requests for select to authenticated
using (user_id=auth.uid() or public.portify_is_admin());
drop policy if exists "Users insert own activity" on public.user_activity;
create policy "Users insert own activity" on public.user_activity for insert to authenticated
with check (user_id=auth.uid());
drop policy if exists "Users read own activity" on public.user_activity;
create policy "Users read own activity" on public.user_activity for select to authenticated
using (user_id=auth.uid() or public.portify_is_admin());
drop policy if exists "Public read enabled themes" on public.portify_themes;
create policy "Public read enabled themes" on public.portify_themes for select to anon,authenticated using(active=true);

-- Existing authenticated report / verification policies remain in place.
-- This migration intentionally does not grant service_role credentials to client code.
notify pgrst, 'reload schema';

-- Seed the six built-in catalogue themes; visual rendering still requires a matching app template.
insert into public.portify_themes(id,name,description,category,tier,active)
values
 ('minimal','Minimal','Clean and simple portfolio design','Student','free',true),
 ('dark-pro','Dark Pro','Modern dark portfolio for professionals','Professional','free',true),
 ('creative','Creative','Colorful design for creative students','Creative','free',true),
 ('academic','Academic','Perfect for academic achievements','Academic','free',true),
 ('freelancer','Freelancer','Showcase your skills and projects','Freelancer','free',true),
 ('professional','Professional','A polished professional portfolio','Professional','free',true)
on conflict(id) do nothing;

drop policy if exists "Users submit profile reports" on public.user_reports;
create policy "Users submit profile reports" on public.user_reports for insert to authenticated
with check (reporter_id = auth.uid() and reported_user_id <> auth.uid());
drop policy if exists "Admins manage profile reports" on public.user_reports;
create policy "Admins manage profile reports" on public.user_reports for all to authenticated
using (public.portify_is_admin()) with check (public.portify_is_admin());

-- Registration is blocked at the Auth database trigger as well as the signup UI.
create or replace function public.handle_new_portify_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare cfg jsonb;
begin
  select config into cfg from public.platform_settings where id=1;
  if coalesce((cfg->>'registrationEnabled')::boolean,true) = false then
    raise exception 'New registrations are temporarily disabled by Portify BD administration.';
  end if;
  insert into public.profiles (id, full_name, created_at)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.created_at)
  on conflict (id) do nothing;
  insert into public.admin_notifications(title,body,channel,status)
  values ('New student registration', coalesce(new.raw_user_meta_data->>'full_name',new.email,'A student') || ' registered on Portify BD.', 'in_app','published');
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_portify_profile on auth.users;
create trigger on_auth_user_created_portify_profile after insert on auth.users
for each row execute procedure public.handle_new_portify_user();

create index if not exists portfolios_featured_idx on public.portfolios(is_featured,created_at desc);
notify pgrst, 'reload schema';

-- Notify the admin queue when a new abuse report or verification request arrives.
create or replace function public.portify_notify_admin_queue()
returns trigger language plpgsql security definer set search_path = public as $$
begin
 if TG_TABLE_NAME = 'portfolio_reports' then
   insert into public.admin_notifications(title,body,channel,status)
   values ('New portfolio report','A portfolio abuse report was submitted for review.','in_app','published');
 elsif TG_TABLE_NAME = 'student_verification_requests' then
   insert into public.admin_notifications(title,body,channel,status)
   values ('New verification request','A student submitted a verification request.','in_app','published');
 elsif TG_TABLE_NAME = 'user_reports' then
   insert into public.admin_notifications(title,body,channel,status)
   values ('New profile report','A student profile was reported for review.','in_app','published');
 end if;
 return new;
end;
$$;
drop trigger if exists portify_notify_portfolio_report on public.portfolio_reports;
create trigger portify_notify_portfolio_report after insert on public.portfolio_reports
for each row execute function public.portify_notify_admin_queue();
drop trigger if exists portify_notify_verification on public.student_verification_requests;
create trigger portify_notify_verification after insert on public.student_verification_requests
for each row execute function public.portify_notify_admin_queue();
drop trigger if exists portify_notify_user_report on public.user_reports;
create trigger portify_notify_user_report after insert on public.user_reports
for each row execute function public.portify_notify_admin_queue();
notify pgrst, 'reload schema';

create or replace function public.portify_notify_portfolio_published()
returns trigger language plpgsql security definer set search_path = public as $$
begin
 if tg_op='INSERT' then
   if new.status='published' then
     insert into public.admin_notifications(title,body,channel,status)
     values ('New portfolio published', coalesce(new.title,'A student portfolio') || ' is now public.', 'in_app','published');
   end if;
 elsif new.status='published' and old.status is distinct from 'published' then
   insert into public.admin_notifications(title,body,channel,status)
   values ('New portfolio published', coalesce(new.title,'A student portfolio') || ' is now public.', 'in_app','published');
 end if;
 return new;
end;
$$;
drop trigger if exists portify_notify_portfolio_published on public.portfolios;
create trigger portify_notify_portfolio_published after insert or update of status on public.portfolios
for each row execute function public.portify_notify_portfolio_published();
notify pgrst, 'reload schema';

-- Admin-uploaded theme preview images. Upload is server-side with service_role only.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('theme-previews','theme-previews',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
notify pgrst, 'reload schema';




-- ===== ROLE-BASED PORTALS AND CLOUD SYNC =====



-- Portify BD: repair student/admin roles and portfolio cloud sync.
-- Run AFTER supabase/schema.sql and supabase/admin-control-center.sql.
-- Safe to re-run. This migration does not create or expose a service-role key.

create extension if not exists pgcrypto;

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
  seo_title text,
  seo_description text,
  og_image_url text,
  is_featured boolean not null default false,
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

create table if not exists public.user_activity (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  portfolio_id uuid references public.portfolios(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.portfolios add column if not exists is_featured boolean not null default false;
alter table public.profiles add column if not exists verified boolean not null default false;

create index if not exists profiles_created_at_idx on public.profiles(created_at desc);
create index if not exists portfolios_owner_id_idx on public.portfolios(owner_id);
create index if not exists portfolios_theme_idx on public.portfolios(theme);
create index if not exists portfolios_status_idx on public.portfolios(status);
create index if not exists portfolio_views_portfolio_id_idx on public.portfolio_views(portfolio_id);
create index if not exists portfolio_views_viewed_at_idx on public.portfolio_views(viewed_at desc);
create index if not exists portfolio_downloads_portfolio_id_idx on public.portfolio_downloads(portfolio_id);
create index if not exists portfolio_downloads_owner_id_idx on public.portfolio_downloads(owner_id);
create index if not exists user_activity_user_created_idx on public.user_activity(user_id,created_at desc);

alter table public.profiles enable row level security;
alter table public.portfolios enable row level security;
alter table public.portfolio_views enable row level security;
alter table public.portfolio_downloads enable row level security;
alter table public.user_activity enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.portfolios to authenticated, service_role;
grant select, insert on public.portfolio_views to anon, authenticated, service_role;
grant select, insert on public.portfolio_downloads to authenticated, service_role;
grant select, insert on public.user_activity to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

create or replace function public.portify_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- A student may only create/update their own profile as role=user.
drop policy if exists "Profiles read own or admin" on public.profiles;
create policy "Profiles read own or admin" on public.profiles for select to authenticated
using (auth.uid() = id or public.portify_is_admin());
drop policy if exists "Profiles insert own" on public.profiles;
create policy "Profiles insert own" on public.profiles for insert to authenticated
with check (auth.uid() = id and role = 'user');
drop policy if exists "Profiles update own" on public.profiles;
create policy "Profiles update own" on public.profiles for update to authenticated
using (auth.uid() = id) with check (auth.uid() = id and role = 'user');

drop policy if exists "Owners manage portfolios" on public.portfolios;
create policy "Owners manage portfolios" on public.portfolios for all to authenticated
using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "Public read published portfolios" on public.portfolios;
create policy "Public read published portfolios" on public.portfolios for select to anon, authenticated
using (status = 'published');

drop policy if exists "Public insert portfolio views" on public.portfolio_views;
create policy "Public insert portfolio views" on public.portfolio_views for insert to anon, authenticated
with check (exists (select 1 from public.portfolios p where p.id = portfolio_id and p.status = 'published'));
drop policy if exists "Owners read portfolio views" on public.portfolio_views;
create policy "Owners read portfolio views" on public.portfolio_views for select to authenticated
using (exists (select 1 from public.portfolios p where p.id = portfolio_id and p.owner_id = auth.uid()));
drop policy if exists "Owners read portfolio downloads" on public.portfolio_downloads;
create policy "Owners read portfolio downloads" on public.portfolio_downloads for select to authenticated
using (owner_id = auth.uid());
drop policy if exists "Users insert own activity" on public.user_activity;
create policy "Users insert own activity" on public.user_activity for insert to authenticated
with check (user_id = auth.uid());
drop policy if exists "Users read own activity" on public.user_activity;
create policy "Users read own activity" on public.user_activity for select to authenticated
using (user_id = auth.uid() or public.portify_is_admin());

-- Keep profiles in sync for new registrations, even if this migration is installed late.
create or replace function public.handle_new_portify_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare cfg jsonb;
begin
  if to_regclass('public.platform_settings') is not null then
    execute 'select config from public.platform_settings where id = 1' into cfg;
    if coalesce((cfg->>'registrationEnabled')::boolean, true) = false then
      raise exception 'New registrations are temporarily disabled by Portify BD administration.';
    end if;
  end if;
  insert into public.profiles(id,full_name,role,created_at)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),'user',new.created_at)
  on conflict(id) do nothing;
  if to_regclass('public.admin_notifications') is not null then
    execute 'insert into public.admin_notifications(title,body,channel,status) values ($1,$2,$3,$4)'
      using 'New student registration', coalesce(new.raw_user_meta_data->>'full_name',new.email,'A student') || ' registered on Portify BD.', 'in_app', 'published';
  end if;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_portify_profile on auth.users;
create trigger on_auth_user_created_portify_profile after insert on auth.users
for each row execute function public.handle_new_portify_user();

-- Backfill ALL existing Auth users into profiles; do not overwrite their chosen names.
insert into public.profiles(id,full_name,role,created_at)
select id,coalesce(raw_user_meta_data->>'full_name',''),'user',created_at
from auth.users
on conflict(id) do update set
  created_at=excluded.created_at,
  full_name=case when public.profiles.full_name='' then excluded.full_name else public.profiles.full_name end;

notify pgrst, 'reload schema';




-- Final PostgREST schema refresh
notify pgrst, 'reload schema';
