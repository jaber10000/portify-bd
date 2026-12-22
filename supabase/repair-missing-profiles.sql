-- Portify BD hotfix: create/repair public.profiles when the Admin API reports
-- "Could not find the table 'public.profiles' in the schema cache".
-- Run this in the SAME Supabase project referenced by NEXT_PUBLIC_SUPABASE_URL.
-- Safe to re-run. It does not change existing admin roles or user passwords.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  bio text not null default '',
  role text not null default 'user',
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists verified boolean not null default false;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- Restrict role values without overwriting any existing admin role.
do $$ begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_role_allowed_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_allowed_check
      check (role in ('user','admin')) not valid;
  end if;
end $$;
alter table public.profiles validate constraint profiles_role_allowed_check;

create index if not exists profiles_created_at_idx on public.profiles(created_at desc);

-- Backfill accounts that were registered before the profile trigger existed.
-- Existing rows (including admin roles) are deliberately left unchanged.
insert into public.profiles (id, full_name, role, created_at)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'full_name', ''),
  'user',
  u.created_at
from auth.users u
on conflict (id) do nothing;

-- Ensure future signups automatically receive a student profile.
create or replace function public.handle_new_portify_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role, created_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'user',
    new.created_at
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_portify_profile on auth.users;
create trigger on_auth_user_created_portify_profile
after insert on auth.users
for each row execute function public.handle_new_portify_user();

alter table public.profiles enable row level security;
grant usage on schema public to authenticated, service_role;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

-- Reload PostgREST's schema cache so /rest/v1/profiles is immediately discoverable.
notify pgrst, 'reload schema';
