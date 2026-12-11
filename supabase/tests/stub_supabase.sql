-- SOLO per test su Postgres locale: imita ruoli, auth.uid() e publication di Supabase.
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
create publication supabase_realtime;
