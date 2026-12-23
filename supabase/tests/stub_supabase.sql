-- SOLO per test su Postgres locale: imita ruoli, auth.uid() e publication di Supabase.
create role anon; create role authenticated;
create schema auth;
create table auth.users (
  id uuid primary key,
  email_confirmed_at timestamptz,
  is_anonymous boolean not null default true
);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create schema cron;
create table cron.test_jobs (
  job_name text primary key,
  schedule text not null,
  command text not null
);
create function cron.schedule(p_name text, p_schedule text, p_command text) returns bigint
language plpgsql as $$
begin
  insert into cron.test_jobs (job_name, schedule, command)
    values (p_name, p_schedule, p_command)
    on conflict (job_name) do update
      set schedule = excluded.schedule, command = excluded.command;
  return 1;
end $$;
grant usage on schema auth, public to anon, authenticated;
create publication supabase_realtime;
