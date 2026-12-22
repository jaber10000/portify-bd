-- Smart Toolbox: Quick Save Box + Reminder Center cloud sync, usage counts and admin view. Additive and re-runnable.
-- Run in Supabase Dashboard > SQL Editor.
create table if not exists public.tool_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  tool text not null,
  data jsonb not null default '{}'::jsonb,
  uses integer not null default 0,
  last_used timestamptz,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, tool)
);
alter table public.tool_state enable row level security;
drop policy if exists "Tool state read own" on public.tool_state;
create policy "Tool state read own" on public.tool_state for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Tool state insert own" on public.tool_state;
create policy "Tool state insert own" on public.tool_state for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Tool state update own" on public.tool_state;
create policy "Tool state update own" on public.tool_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists tool_state_tool_idx on public.tool_state (tool, updated_at desc);
-- Admin pages read every row through the server-only service role key, which bypasses RLS.
grant all on public.tool_state to service_role;
