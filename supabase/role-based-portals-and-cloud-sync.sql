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
