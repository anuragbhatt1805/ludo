-- Cleanup function and scheduled pg_cron jobs (FR-26, FR-27, deployment.md §5)

create or replace function public.cleanup_old_rooms()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  delete from public.rooms
  where created_at < now() - interval '1 month';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.cleanup_old_rooms() from public, anon, authenticated;
grant execute on function public.cleanup_old_rooms() to service_role;

do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'delete-old-rooms',
      '30 20 * * *',
      $cmd$ select public.cleanup_old_rooms(); $cmd$
    );
    perform cron.schedule(
      'trim-cron-log',
      '45 20 * * *',
      $cmd$ delete from cron.job_run_details where end_time < now() - interval '7 days'; $cmd$
    );
  end if;
end $do$;
