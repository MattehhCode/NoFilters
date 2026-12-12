\set ON_ERROR_STOP on
set role authenticated;

create function pg_temp.as_user(n int) returns void language sql as
  $$ select set_config('test.uid', '00000000-0000-0000-0000-' || lpad(n::text, 12, '0'), false) $$;
create function pg_temp.fails(q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'doveva fallire: %', q;
end $$;

reset role;
do $$ begin
  assert exists (
    select 1 from cron.test_jobs
    where job_name = 'no-filters-room-cleanup'
      and schedule = '*/15 * * * *'
      and command like '%delete from public.rooms%'
  ), 'job pg_cron di pulizia non configurato';
end $$;
set role authenticated;

select pg_temp.as_user(1);
select public.create_room('Marco', '🦊') as code \gset
select set_config('test.code', :'code', false);

select pg_temp.as_user(2);
select public.join_room(lower(:'code'), 'Giulia', '🐼');
select pg_temp.fails(format('select public.start_game(%L)', :'code'));
select pg_temp.as_user(1);
select pg_temp.fails(format('select public.start_game(%L)', :'code'));  -- solo 2 giocatori

select pg_temp.as_user(3);
select pg_temp.fails(format('select public.join_room(%L, ''marco'', ''x'')', :'code'));
select public.join_room(:'code', 'Luca', '🐸');

select pg_temp.as_user(99);
do $$ begin assert (select count(*) from public.players) = 0, 'un estraneo non deve leggere'; end $$;
select pg_temp.fails('update public.rooms set status = ''ended''');
select pg_temp.fails(format('select public.lock_as_host(%L)', :'code'));

select pg_temp.as_user(1);
select public.start_game(:'code');
select public.heartbeat_room(:'code');
select tv_token as tvtoken from public.rooms where code = :'code' \gset
select pg_temp.as_user(99);
select public.view_room_tv(:'tvtoken');
select pg_temp.as_user(1);
do $$
declare c text := current_setting('test.code'); seen uuid[] := '{}'; r public.rooms; first_judge uuid;
begin
  for i in 1..10 loop
    select * into r from public.rooms where code = c;
    assert r.current_round = i and r.status = 'judge_writing', 'round errato';
    if i = 1 then first_judge := r.current_judge_id; end if;
    if i <= 3 then seen := seen || r.current_judge_id; end if;
    if i = 4 then assert r.current_judge_id = first_judge, 'la rotazione non riparte'; end if;
    perform public.next_round(c, i);
    perform public.next_round(c, i);  -- doppio click ignorato
  end loop;
  assert (select count(distinct x) from unnest(seen) x) = 3, 'giudici ripetuti';
  assert (select status from public.rooms where code = c) = 'ended', 'non terminata';
end $$;
select pg_temp.as_user(4);
select pg_temp.fails(format('select public.join_room(%L, ''Anna'', ''x'')', :'code'));

-- limite 8 giocatori e passaggio dell'host
select pg_temp.as_user(10);
select public.create_room('H', 'x') as c2 \gset
do $$ begin end $$;
select pg_temp.as_user(n), public.join_room(:'c2', 'P' || n, 'x') from generate_series(11, 17) n;
select pg_temp.as_user(18);
select pg_temp.fails(format('select public.join_room(%L, ''P18'', ''x'')', :'c2'));
reset role;
update public.players set last_seen_at = now() - interval '1 minute'
  where room_code = :'c2' and user_id = '00000000-0000-0000-0000-000000000010';
set role authenticated;
select pg_temp.as_user(11);
select public.heartbeat_room(:'c2');
select set_config('test.code', :'c2', false);
do $$ begin
  assert (select p.nickname from public.rooms r join public.players p on p.id = r.host_id
          where r.code = current_setting('test.code')) = 'P11', 'heartbeat non trasferisce l''host';
end $$;
select pg_temp.as_user(10);
select public.leave_room(:'c2');
\echo TUTTI I TEST SUPERATI
