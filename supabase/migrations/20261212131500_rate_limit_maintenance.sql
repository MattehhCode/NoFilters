create or replace function public.check_rpc_rate_limit(
  p_action text,
  p_limit int,
  p_window interval
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null then raise exception 'Non autenticato'; end if;
  if p_limit < 1 or p_window <= interval '0 seconds' then
    raise exception 'Configurazione rate limit non valida';
  end if;

  insert into public.rpc_rate_limits (user_id, action_name, window_started_at, request_count)
    values (v_uid, p_action, clock_timestamp(), 1)
  on conflict (user_id, action_name) do update
    set window_started_at = case
          when public.rpc_rate_limits.window_started_at <= clock_timestamp() - p_window
            then clock_timestamp()
          else public.rpc_rate_limits.window_started_at
        end,
        request_count = case
          when public.rpc_rate_limits.window_started_at <= clock_timestamp() - p_window
            then 1
          else public.rpc_rate_limits.request_count + 1
        end
  returning request_count into v_count;

  if v_count > p_limit then
    raise exception 'Troppe richieste: riprova tra poco';
  end if;
end $$;

select cron.schedule(
  'no-filters-rate-limit-cleanup',
  '*/15 * * * *',
  $job$delete from public.rpc_rate_limits
    where window_started_at < now() - interval '24 hours'$job$
);
