-- Focus Mate cloud sync + admin insights. Additive and re-runnable.
-- Run in Supabase Dashboard > SQL Editor.
create table if not exists public.focus_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.focus_state enable row level security;

-- Students can only see and change their own row.
-- Admin pages read every row through the server-only service role key, which bypasses RLS.
drop policy if exists "Focus read own" on public.focus_state;
create policy "Focus read own" on public.focus_state for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Focus insert own" on public.focus_state;
create policy "Focus insert own" on public.focus_state for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Focus update own" on public.focus_state;
create policy "Focus update own" on public.focus_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists focus_state_updated_idx on public.focus_state (updated_at desc);
