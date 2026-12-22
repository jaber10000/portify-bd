-- Portify BD: cloud analytics repair migration
-- Run this in Supabase Dashboard -> SQL Editor if the Admin page says
-- "Could not find the table public.portfolios in the schema cache".
-- Safe to re-run. This creates the minimum tables queried by /api/admin/metrics.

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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.portfolio_views (
  id bigint generated always as identity primary key,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  viewed_at timestamptz not null default now()
);

create index if not exists portfolios_owner_id_idx on public.portfolios(owner_id);
create index if not exists portfolios_slug_idx on public.portfolios(slug);
create index if not exists portfolio_views_portfolio_id_idx on public.portfolio_views(portfolio_id);

-- Download events are recorded separately from views so admin reports can
-- distinguish PDF/print exports from public page visits.
create table if not exists public.portfolio_downloads (
  id bigint generated always as identity primary key,
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  downloaded_at timestamptz not null default now(),
  format text not null default 'pdf' check (format in ('pdf','print'))
);
create index if not exists portfolio_downloads_portfolio_id_idx on public.portfolio_downloads(portfolio_id);
create index if not exists portfolio_downloads_owner_id_idx on public.portfolio_downloads(owner_id);
create index if not exists portfolio_downloads_downloaded_at_idx on public.portfolio_downloads(downloaded_at);

alter table public.profiles enable row level security;
alter table public.portfolios enable row level security;
alter table public.portfolio_views enable row level security;
alter table public.portfolio_downloads enable row level security;

-- The server-side service role bypasses RLS. These grants also make the
-- schema consistent for authenticated/anon clients under the policies.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.portfolios to authenticated, service_role;
grant select, insert on public.portfolio_views to anon, authenticated, service_role;
grant select on public.portfolio_views to authenticated, service_role;
grant select, insert on public.portfolio_downloads to authenticated, service_role;

notify pgrst, 'reload schema';

-- Ensure every Auth account appears in the admin user totals.
create or replace function public.handle_new_portify_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_portify_profile on auth.users;
create trigger on_auth_user_created_portify_profile after insert on auth.users
for each row execute procedure public.handle_new_portify_user();
insert into public.profiles (id, full_name, created_at)
select id, coalesce(raw_user_meta_data ->> 'full_name', ''), created_at from auth.users
on conflict (id) do update set
  created_at = excluded.created_at,
  full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;

-- Policies required by the authenticated portfolio sync API.
create or replace function public.portify_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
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

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.portfolios to authenticated, service_role;
grant select, insert on public.portfolio_views to anon, authenticated, service_role;
grant select, insert on public.portfolio_downloads to authenticated, service_role;
notify pgrst, 'reload schema';
