create or replace function public.consume_portify_ai_quota(p_feature text)
returns table (
  allowed boolean,
  reason text,
  retry_after_seconds integer,
  user_remaining integer,
  project_remaining integer
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_feature is null or p_feature not in ('resume', 'portfolio') then
    raise exception 'Invalid AI feature';
  end if;

  return query
  select
    true,
    'ok'::text,
    0,
    9999,
    9999;
end;
$$;