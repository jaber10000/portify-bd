-- Student Notes cloud sync + admin tracing. Additive and re-runnable.
-- Run in Supabase Dashboard > SQL Editor.
create table if not exists public.notes_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.notes_state enable row level security;

-- Students can only see and change their own row.
-- Admin pages read every row through the server-only service role key, which bypasses RLS.
drop policy if exists "Notes read own" on public.notes_state;
create policy "Notes read own" on public.notes_state for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Notes insert own" on public.notes_state;
create policy "Notes insert own" on public.notes_state for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Notes update own" on public.notes_state;
create policy "Notes update own" on public.notes_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists notes_state_updated_idx on public.notes_state (updated_at desc);
