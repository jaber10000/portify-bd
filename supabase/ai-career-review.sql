-- Portify BD: independent AI Resume Analyzer and AI Portfolio Review history.
-- Run this migration in the Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.ai_resume_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null default 'Resume',
  ats_score integer not null default 0 check (ats_score between 0 and 100),
  analysis jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ai_resume_analyses_user_created_idx
  on public.ai_resume_analyses(user_id, created_at desc);

alter table public.ai_resume_analyses enable row level security;
drop policy if exists "Students read own resume analyses" on public.ai_resume_analyses;
create policy "Students read own resume analyses" on public.ai_resume_analyses
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Students create own resume analyses" on public.ai_resume_analyses;
create policy "Students create own resume analyses" on public.ai_resume_analyses
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Students delete own resume analyses" on public.ai_resume_analyses;
create policy "Students delete own resume analyses" on public.ai_resume_analyses
  for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.ai_portfolio_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_url text not null,
  portfolio_score integer not null default 0 check (portfolio_score between 0 and 100),
  analysis jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists ai_portfolio_reviews_user_created_idx
  on public.ai_portfolio_reviews(user_id, created_at desc);

alter table public.ai_portfolio_reviews enable row level security;
drop policy if exists "Students read own portfolio reviews" on public.ai_portfolio_reviews;
create policy "Students read own portfolio reviews" on public.ai_portfolio_reviews
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Students create own portfolio reviews" on public.ai_portfolio_reviews;
create policy "Students create own portfolio reviews" on public.ai_portfolio_reviews
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Students delete own portfolio reviews" on public.ai_portfolio_reviews;
create policy "Students delete own portfolio reviews" on public.ai_portfolio_reviews
  for delete to authenticated using (auth.uid() = user_id);

-- No public/anon access. Admin API reads these tables with the server-only service role key.
revoke all on public.ai_resume_analyses from anon;
revoke all on public.ai_portfolio_reviews from anon;
grant select, insert, delete on public.ai_resume_analyses to authenticated;
grant select, insert, delete on public.ai_portfolio_reviews to authenticated;
