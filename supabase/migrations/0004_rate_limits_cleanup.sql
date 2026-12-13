-- Weekly cleanup for rate_limits counter buckets older than 7 days

create or replace function public.cleanup_old_rate_limits()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  delete from public.rate_limits
  where window_start < now() - interval '7 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_old_rate_limits() from public, anon, authenticated;
grant execute on function public.cleanup_old_rate_limits() to service_role;

do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'cleanup-rate-limits',
      '0 21 * * 0',
      $cmd$ select public.cleanup_old_rate_limits(); $cmd$
    );
  end if;
end $do$;
