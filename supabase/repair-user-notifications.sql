-- Portify BD: repair the student in-app notifications table.

create extension if not exists pgcrypto;

-- Admin announcement records. Publishing is performed by the authenticated
-- server-side admin API using the service-role key; browser users cannot write here.
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  channel text not null default 'in_app',
  status text not null default 'published' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now()
);
create index if not exists admin_notifications_created_idx
  on public.admin_notifications(created_at desc);
alter table public.admin_notifications enable row level security;
grant all on public.admin_notifications to service_role;

-- Run this file in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now(),
  read_at timestamptz
);

-- Repair columns when a partial/older version of the table already exists.
alter table public.user_notifications add column if not exists id uuid default gen_random_uuid();
alter table public.user_notifications add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.user_notifications add column if not exists title text not null default 'Notification';
alter table public.user_notifications add column if not exists body text not null default '';
alter table public.user_notifications add column if not exists created_at timestamptz not null default now();
alter table public.user_notifications add column if not exists read_at timestamptz;

update public.user_notifications set id = gen_random_uuid() where id is null;
alter table public.user_notifications alter column id set not null;
create unique index if not exists user_notifications_id_uidx on public.user_notifications(id);
create index if not exists user_notifications_user_created_idx
  on public.user_notifications(user_id, created_at desc);

alter table public.user_notifications enable row level security;
drop policy if exists "Users read own notifications" on public.user_notifications;
create policy "Users read own notifications" on public.user_notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users mark own notifications read" on public.user_notifications;
create policy "Users mark own notifications read" on public.user_notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, update on public.user_notifications to authenticated;
grant all on public.user_notifications to service_role;
