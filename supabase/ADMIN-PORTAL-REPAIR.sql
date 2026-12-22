-- Portify BD: additive Admin Portal repair migration
-- Use this file when the 9 core public tables already exist.
-- Safe to re-run. Run in Supabase SQL Editor on the same project as .env.local.
-- This does not create/move localStorage data and never exposes service_role credentials.

begin;

-- Columns required by the current Admin API/UI.
alter table public.profiles
  add column if not exists verified boolean not null default false;

alter table public.portfolios
  add column if not exists is_featured boolean not null default false;

alter table public.portfolio_reports
  add column if not exists review_notes text not null default '',
  add column if not exists reviewed_at timestamptz;

alter table public.student_verification_requests
  add column if not exists review_notes text not null default '',
  add column if not exists reviewed_at timestamptz;

alter table public.portify_themes
  add column if not exists category text not null default 'General',
  add column if not exists tier text not null default 'free',
  add column if not exists preview_url text;

-- Admin platform configuration and notification tables.
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings(id, config)
values (1, '{
  "siteName":"Portify BD",
  "maintenanceMode":false,
  "registrationEnabled":true,
  "defaultTheme":"minimal",
  "publicShowcaseEnabled":true,
  "maxPortfoliosPerUser":5,
  "allowedFileTypes":["image/jpeg","image/png","image/webp","application/pdf"],
  "maxUploadSizeMb":5,
  "announcement":"",
  "termsContent":"",
  "privacyContent":""
}'::jsonb)
on conflict (id) do nothing;

create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  channel text not null default 'in_app',
  status text not null default 'published'
    check (status in ('draft','published','archived')),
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
  status text not null default 'pending'
    check (status in ('pending','reviewing','resolved','dismissed')),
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

-- RLS: browser users can submit/read only their own student-facing records.
alter table public.platform_settings enable row level security;
alter table public.admin_notifications enable row level security;
alter table public.user_notifications enable row level security;
alter table public.user_reports enable row level security;
alter table public.admin_audit_log enable row level security;

drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications"
  on public.user_notifications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users mark own notifications read" on public.user_notifications;
create policy "Users mark own notifications read"
  on public.user_notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users submit profile reports" on public.user_reports;
create policy "Users submit profile reports"
  on public.user_reports for insert to authenticated
  with check (reporter_id = auth.uid() and reported_user_id <> auth.uid());

drop policy if exists "Admins manage profile reports" on public.user_reports;
create policy "Admins manage profile reports"
  on public.user_reports for all to authenticated
  using (public.portify_is_admin())
  with check (public.portify_is_admin());

-- Admin RLS policies use the SECURITY DEFINER helper to avoid profiles-policy recursion.
drop policy if exists "Admins manage portfolio reports" on public.portfolio_reports;
create policy "Admins manage portfolio reports"
  on public.portfolio_reports for all to authenticated
  using (public.portify_is_admin())
  with check (public.portify_is_admin());

drop policy if exists "Admins review verification requests" on public.student_verification_requests;
create policy "Admins review verification requests"
  on public.student_verification_requests for update to authenticated
  using (public.portify_is_admin())
  with check (public.portify_is_admin());

drop policy if exists "Admins manage themes" on public.portify_themes;
create policy "Admins manage themes"
  on public.portify_themes for all to authenticated
  using (public.portify_is_admin())
  with check (public.portify_is_admin());

-- Service-role API routes perform platform-wide admin operations server-side.
grant usage on schema public to service_role;
grant all on public.platform_settings to service_role;
grant all on public.admin_notifications to service_role;
grant all on public.user_notifications to service_role;
grant all on public.user_reports to service_role;
grant all on public.admin_audit_log to service_role;
grant all on public.portfolio_reports to service_role;
grant all on public.student_verification_requests to service_role;
grant all on public.portify_themes to service_role;
grant select, update on public.user_notifications to authenticated;
grant insert on public.user_reports to authenticated;
grant select on public.portify_themes to anon, authenticated;

create index if not exists admin_notifications_created_idx
  on public.admin_notifications(created_at desc);
create index if not exists user_notifications_user_created_idx
  on public.user_notifications(user_id, created_at desc);
create index if not exists user_reports_status_idx
  on public.user_reports(status, created_at desc);
create index if not exists portfolios_featured_idx
  on public.portfolios(is_featured, created_at desc);

-- Storage bucket for admin-uploaded theme previews.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'theme-previews',
  'theme-previews',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

notify pgrst, 'reload schema';
commit;
