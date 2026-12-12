do $$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null then
    if to_regnamespace('cron') is not null then
      raise exception 'Lo schema cron esiste ma pg_cron non è installato correttamente';
    end if;
    begin
      execute 'create extension if not exists pg_cron with schema pg_catalog';
    exception
      when undefined_file or insufficient_privilege or feature_not_supported then
        raise exception 'Impossibile abilitare pg_cron; abilita l''estensione nel progetto Supabase. Dettaglio: %', sqlerrm;
    end;
  end if;

  if to_regprocedure('cron.schedule(text,text,text)') is null then
    raise exception 'pg_cron.schedule non è disponibile: abilita pg_cron nel progetto Supabase';
  end if;
end $$;

select cron.schedule(
  'no-filters-room-cleanup',
  '*/15 * * * *',
  $job$delete from public.rooms where last_activity_at < now() - interval '24 hours'$job$
);
