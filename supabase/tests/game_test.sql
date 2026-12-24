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
  assert exists (
    select 1 from cron.test_jobs
    where job_name = 'no-filters-rate-limit-cleanup'
      and schedule = '*/15 * * * *'
      and command like '%delete from public.rpc_rate_limits%'
  ), 'job pg_cron di pulizia rate limit non configurato';
end $$;
set role authenticated;

select pg_temp.as_user(1);
select public.create_room('Marco', '🦊') as code \gset
select set_config('test.code', :'code', false);
select tv_token as tvtoken from public.rooms where code = :'code' \gset
select set_config('test.tvtoken', :'tvtoken', false);

select pg_temp.as_user(2);
select public.join_room(lower(:'code'), 'Giulia', '🐼');
select pg_temp.fails(format('select public.start_game(%L)', :'code'));
select pg_temp.as_user(1);
select pg_temp.fails(format('select public.start_game(%L)', :'code'));  -- solo 2 giocatori

select pg_temp.as_user(3);
select pg_temp.fails(format('select public.join_room(%L, ''marco'', ''x'')', :'code'));
select public.join_room(:'code', 'Luca', '🐸');

select pg_temp.as_user(1);
select public.set_room_background_media(:'code', 'https://cdn.example.com/music.mp3?token=public');
select pg_temp.as_user(2);
select pg_temp.fails(format(
  'select public.set_room_background_media(%L, %L)', :'code', 'https://cdn.example.com/music.mp3'
));
select pg_temp.as_user(1);
select pg_temp.fails(format(
  'select public.set_room_background_media(%L, %L)', :'code', 'http://cdn.example.com/music.mp3'
));
select pg_temp.fails(format(
  'select public.set_room_background_media(%L, %L)', :'code', 'https://user:password@cdn.example.com/music.mp3'
));
select pg_temp.fails(format(
  'select public.set_room_background_media(%L, %L)', :'code', 'https://www.youtube.com/watch?v=abc'
));
select public.set_room_background_media(:'code', 'https://www.youtube.com/watch?v=abcDEF_1234');
do $$ begin
  assert (
    select background_media_url from public.rooms where code = current_setting('test.code')
  ) = 'https://www.youtube.com/watch?v=abcDEF_1234', 'l''host non salva il link YouTube';
end $$;
select public.set_room_background_media(:'code', null);
select public.set_room_background_media(:'code', 'https://cdn.example.com/music.mp3?token=public');
do $$ begin
  assert (
    select background_media_url from public.rooms where code = current_setting('test.code')
  ) = 'https://cdn.example.com/music.mp3?token=public', 'l''host non salva l''audio';
  assert public.view_room_tv(current_setting('test.tvtoken')::uuid)->>'background_media_url'
    = 'https://cdn.example.com/music.mp3?token=public', 'la TV non riceve il link audio';
end $$;

select pg_temp.as_user(2);
select pg_temp.fails(format(
  'select public.set_room_question_packs(%L, ARRAY[''base'', ''friends_night''])', :'code'
));
select pg_temp.as_user(1);
select public.set_room_question_packs(:'code', ARRAY['base', 'friends_night']);
reset role;
do $$ begin
  assert (
    select enabled_question_pack_ids = ARRAY['base', 'friends_night']
    from public.rooms where code = current_setting('test.code')
  ), 'l''host non salva i mazzi selezionati';
  assert jsonb_array_length(public.get_question_pack_catalog()) = 2,
    'il catalogo non restituisce i mazzi disponibili';
end $$;
reset role;
insert into public.question_packs (id, name, description, is_free)
  values ('test_paid', 'Mazzo test', 'Solo per il test SQL.', false);
insert into auth.users (id, email_confirmed_at, is_anonymous)
  values ('00000000-0000-0000-0000-000000000001', null, true);
insert into public.user_pack_entitlements (user_id, pack_id)
  values ('00000000-0000-0000-0000-000000000001', 'test_paid');
set role authenticated;
select pg_temp.as_user(1);
do $$ begin
  assert not (
    select (pack->>'is_available')::boolean
    from jsonb_array_elements(public.get_question_pack_catalog()) as entries(pack)
    where pack->>'id' = 'test_paid'
  ), 'un account ospite non deve poter usare un pacchetto acquistabile';
end $$;
select pg_temp.fails(format(
  'select public.set_room_question_packs(%L, ARRAY[''base'', ''friends_night'', ''test_paid''])',
  :'code'
));
reset role;
update auth.users set email_confirmed_at = clock_timestamp(), is_anonymous = false
  where id = '00000000-0000-0000-0000-000000000001';
set role authenticated;
select pg_temp.as_user(1);
do $$ begin
  assert (
    select (pack->>'is_available')::boolean
    from jsonb_array_elements(public.get_question_pack_catalog()) as entries(pack)
    where pack->>'id' = 'test_paid'
  ), 'un account con email verificata e diritto deve poter usare il pacchetto';
end $$;
select public.set_room_question_packs(:'code', ARRAY['base', 'friends_night', 'test_paid']);
select public.set_room_question_packs(:'code', ARRAY['base', 'friends_night']);

select pg_temp.as_user(99);
do $$ begin assert (select count(*) from public.players) = 0, 'un estraneo non deve leggere'; end $$;
select pg_temp.fails('update public.rooms set status = ''ended''');
select pg_temp.fails(format('select public.lock_as_host(%L)', :'code'));

select pg_temp.as_user(1);
select public.start_game(:'code');
select public.heartbeat_room(:'code');
select set_config('test.first_judge',
  (select current_judge_id::text from public.rooms where code = :'code'), false);
select user_id as judgeuid from public.players
where id = (select current_judge_id from public.rooms where code = :'code') \gset
select set_config('test.uid', :'judgeuid', false);
select public.heartbeat_room(:'code');
select pg_temp.as_user(2);
select pg_temp.fails(format('select public.roll_question_card(%L)', :'code'));
select set_config('test.uid', :'judgeuid', false);
select (public.roll_question_card(:'code')->>'id') as first_card_id \gset
select (public.roll_question_card(:'code')->>'id') as second_card_id \gset
select pg_temp.fails(format('select public.roll_question_card(%L)', :'code'));
select set_config('test.first_card_id', :'first_card_id', false);
select set_config('test.second_card_id', :'second_card_id', false);
reset role;
do $$ begin
  assert current_setting('test.first_card_id') <> current_setting('test.second_card_id'),
    'il dado ha ripetuto una carta nella stessa partita';
  assert (
    select c.pack_id = any(ARRAY['base', 'friends_night'])
    from public.game_rounds r
    join public.question_cards c on c.id = r.question_card_id
    where r.room_code = current_setting('test.code') and r.round_number = 1
  ), 'il dado ha ignorato i mazzi selezionati';
end $$;
set role authenticated;
select public.submit_round_question(:'code', 'Qual e la tua risposta?');
do $$
declare state jsonb := public.get_round_state(current_setting('test.code'));
begin
  assert state->>'status' = 'players_answering', 'la domanda non avvia le risposte';
  assert state->>'question' = 'Qual e la tua risposta?', 'la domanda non viene salvata';
  assert state->>'can_extend_time' = 'true', 'il giudice non riceve il potere del tempo extra';
end $$;
select public.extend_answer_time(:'code');
select pg_temp.fails(format('select public.extend_answer_time(%L)', :'code'));
do $$ begin
  assert (public.get_round_state(current_setting('test.code'))->>'remaining_seconds')::int between 100 and 105,
    'il potere non aggiunge 15 secondi al timer';
  assert public.get_round_state(current_setting('test.code'))->>'can_extend_time' = 'false',
    'il tempo extra può essere usato più di una volta';
end $$;
select user_id as answeruid from public.players
where room_code = :'code' and id <> (select current_judge_id from public.rooms where code = :'code')
order by joined_at limit 1 \gset
select user_id as missinguid from public.players
where room_code = :'code'
  and id <> (select current_judge_id from public.rooms where code = :'code')
  and user_id <> :'answeruid'::uuid
limit 1 \gset
select set_config('test.uid', :'judgeuid', false);
select pg_temp.fails(format('select public.submit_round_answer(%L, %L)', :'code', 'judge answer'));
select set_config('test.uid', :'answeruid', false);
select public.submit_round_answer(:'code', 'La risposta vincente');
select pg_temp.fails(format('select public.submit_round_answer(%L, %L)', :'code', 'seconda risposta'));
do $$ begin
  assert public.get_round_state(current_setting('test.code'))->>'can_edit_answer' = 'true',
    'la seconda chance non è disponibile dopo il primo invio';
end $$;
select public.edit_round_answer(:'code', 'La risposta vincente modificata');
select pg_temp.fails(format(
  'select public.edit_round_answer(%L, %L)', :'code', 'seconda modifica'
));
reset role;
do $$
begin
  assert (select count(*) from public.rpc_rate_limits
    where user_id = current_setting('test.uid')::uuid
      and action_name = 'submit_answer') = 1,
    'il rate limit non registra l''invio delle risposte';
end $$;
set role authenticated;
do $$
declare state jsonb := public.get_round_state(current_setting('test.code'));
begin
  assert state->>'status' = 'players_answering', 'round chiuso prima della deadline';
  assert state->>'my_answer' = 'La risposta vincente modificata', 'la seconda chance non modifica la risposta';
  assert state->>'can_edit_answer' = 'false', 'la seconda chance può essere usata più volte';
  assert jsonb_array_length(state->'answers') = 0, 'un giocatore vede le risposte altrui';
end $$;
reset role;
update public.game_rounds set answer_deadline_at = now() - interval '1 second'
where room_code = :'code' and round_number = 1;
set role authenticated;
select set_config('test.uid', :'judgeuid', false);
select public.get_round_state(:'code');
select set_config('test.uid', :'missinguid', false);
select pg_temp.fails(format('select public.submit_round_answer(%L, %L)', :'code', 'Troppo tardi'));
do $$
declare state jsonb := public.get_round_state(current_setting('test.code'));
begin
  assert state->>'status' = 'judge_review', 'il timer scaduto non apre la valutazione';
  assert jsonb_array_length(state->'answers') = 0, 'un non giudice vede le risposte in valutazione';
end $$;
select set_config('test.uid', :'judgeuid', false);
do $$
declare state jsonb := public.get_round_state(current_setting('test.code'));
begin
  assert state->>'status' = 'judge_review', 'il round non attende la valutazione';
  assert jsonb_array_length(state->'answers') = 1, 'il giudice non riceve tutte le risposte anonime';
  assert state->'answers'->0->>'text' = 'La risposta vincente modificata', 'contenuto risposta errato';
  assert not (state->'answers'->0 ? 'nickname'), 'l''identita deve restare anonima durante la valutazione';
end $$;
select pg_temp.fails(format('select public.skip_round_winner(%L)', :'code'));
select (public.get_round_state(:'code')->'answers'->0->>'id') as winnerid \gset
select set_config('test.uid', :'answeruid', false);
select pg_temp.fails(format('select public.choose_round_winner(%L, %L)', :'code', :'winnerid'));
select set_config('test.uid', :'judgeuid', false);
select public.choose_round_winner(:'code', :'winnerid');
select public.choose_round_winner(:'code', :'winnerid'); -- chiamata duplicata non duplica il punto
select set_config('test.uid', :'answeruid', false);
do $$
begin
  assert (select score from public.players where user_id = current_setting('test.uid')::uuid) = 1,
    'la risposta vincente assegna esattamente un punto';
  assert (public.get_round_state(current_setting('test.code'))->'answers'->0->>'nickname') is not null,
    'il reveal non mostra il nome del rispondente';
end $$;
select pg_temp.as_user(2);
select pg_temp.fails(format('select public.next_round(%L, 1)', :'code')); -- non host
select pg_temp.as_user(1);
select public.next_round(:'code', 1);
select tv_token as tvtoken from public.rooms where code = :'code' \gset
select pg_temp.as_user(99);
select public.view_room_tv(:'tvtoken');
select set_config('test.tvtoken', :'tvtoken', false);
do $$ begin
  assert public.view_room_tv(current_setting('test.tvtoken')::uuid)->>'background_media_url'
    = 'https://cdn.example.com/music.mp3?token=public',
    'la vista TV non restituisce il link audio selezionato';
end $$;
select pg_temp.as_user(1);
do $$
declare
  c text := current_setting('test.code');
  seen uuid[] := '{}';
  r public.rooms;
  judge_user uuid;
  host_user uuid;
  answer_player record;
  state jsonb;
  winner_answer uuid;
begin
  for i in 2..10 loop
    select * into r from public.rooms where code = c;
    assert r.current_round = i and r.status = 'judge_writing', 'round errato';
    if i <= 3 then seen := seen || r.current_judge_id; end if;
    select user_id into judge_user from public.players where id = r.current_judge_id;
    select user_id into host_user from public.players where id = r.host_id;
    perform set_config('test.uid', judge_user::text, false);
    perform public.heartbeat_room(c);
    perform public.submit_round_question(c, format('Question %s', i));
    for answer_player in
      select user_id from public.players where room_code = c and id <> r.current_judge_id
    loop
      perform set_config('test.uid', answer_player.user_id::text, false);
      perform public.heartbeat_room(c);
      perform public.submit_round_answer(c, format('Answer %s', i));
    end loop;
    perform set_config('test.uid', judge_user::text, false);
    state := public.get_round_state(c);
    assert state->>'status' = 'judge_review', 'invio di tutte le risposte non apre la valutazione';
    execute 'reset role';
    select id into winner_answer from public.round_answers
      where room_code = c and round_number = i and player_id = r.host_id;
    execute 'set role authenticated';
    if winner_answer is null then
      winner_answer := (state->'answers'->0->>'id')::uuid;
    end if;
    perform public.choose_round_winner(c, winner_answer);
    perform set_config('test.uid', host_user::text, false);
    perform public.next_round(c, i);
    perform public.next_round(c, i); -- un doppio click non salta il round
  end loop;
  assert (select count(distinct x) from unnest(seen || current_setting('test.first_judge')::uuid) x) = 3,
    'la rotazione non riparte dal primo giudice';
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

-- Host takeover quando il giudice è offline, seguito da un round senza risposte.
select pg_temp.as_user(20);
select public.create_room('Host originario', 'x') as c3 \gset
select pg_temp.as_user(21);
select public.join_room(:'c3', 'Giocatore 21', 'x');
select pg_temp.as_user(22);
select public.join_room(:'c3', 'Giocatore 22', 'x');
select pg_temp.as_user(20);
select public.start_game(:'c3');
select user_id as scheduled_judge_uid from public.players
where id = (select current_judge_id from public.rooms where code = :'c3') \gset
reset role;
update public.rooms set total_rounds = 2,
  host_id = (select id from public.players
    where room_code = :'c3' and user_id <> :'scheduled_judge_uid'::uuid
    order by joined_at limit 1)
where code = :'c3';
select user_id as takeover_uid from public.players
where id = (select host_id from public.rooms where code = :'c3') \gset
select user_id as remaining_uid from public.players
where room_code = :'c3'
  and user_id <> :'scheduled_judge_uid'::uuid
  and user_id <> :'takeover_uid'::uuid
limit 1 \gset
update public.players set last_seen_at = now()
where room_code = :'c3' and user_id = :'takeover_uid'::uuid;
update public.players set last_seen_at = now()
where room_code = :'c3' and user_id = :'scheduled_judge_uid'::uuid;
set role authenticated;
select set_config('test.code', :'c3', false);
select set_config('test.uid', :'scheduled_judge_uid', false);
select public.heartbeat_room(:'c3');
select public.submit_round_question(:'c3', 'Domanda prima della disconnessione');
select set_config('test.uid', :'takeover_uid', false);
select public.heartbeat_room(:'c3');
select public.submit_round_answer(:'c3', 'Risposta host da rimuovere');
reset role;
update public.players set last_seen_at = now() - interval '1 minute'
where room_code = :'c3' and user_id = :'scheduled_judge_uid'::uuid;
set role authenticated;
select set_config('test.uid', :'takeover_uid', false);
reset role;
do $$
declare state jsonb := public.get_round_state(current_setting('test.code'));
begin
  assert (state->>'is_judge')::boolean, 'l''host online non subentra al giudice offline';
  assert (select current_judge_id = host_id from public.rooms
    where code = current_setting('test.code')), 'il takeover non assegna il ruolo all''host';
  assert (select count(*) from public.round_answers
    where room_code = current_setting('test.code') and round_number = 1) = 0,
    'la risposta del nuovo giudice non è stata rimossa';
end $$;
set role authenticated;
select set_config('test.uid', :'remaining_uid', false);
select public.heartbeat_room(:'c3');
select public.submit_round_answer(:'c3', 'Risposta del giocatore rimasto');
select set_config('test.uid', :'takeover_uid', false);
select (public.get_round_state(:'c3')->'answers'->0->>'id') as takeover_winner_id \gset
select public.choose_round_winner(:'c3', :'takeover_winner_id');
select sum(score) as score_before_empty_round from public.players
where room_code = :'c3' \gset
select set_config('test.score_before_empty_round', :'score_before_empty_round', false);
reset role;
update public.players set last_seen_at = now()
where room_code = :'c3';
set role authenticated;
select set_config('test.uid', :'takeover_uid', false);
select public.next_round(:'c3', 1);
select user_id as empty_round_judge_uid from public.players
where id = (select current_judge_id from public.rooms where code = :'c3') \gset
select set_config('test.uid', :'empty_round_judge_uid', false);
select public.heartbeat_room(:'c3');
select public.submit_round_question(:'c3', 'Domanda senza risposte');
reset role;
update public.game_rounds set answer_deadline_at = now() - interval '1 second'
where room_code = :'c3' and round_number = 2;
set role authenticated;
select set_config('test.uid', :'empty_round_judge_uid', false);
do $$ begin
  assert (select jsonb_array_length(public.get_round_state(current_setting('test.code'))->'answers')) = 0,
    'il round senza risposte non è vuoto';
  assert (public.get_round_state(current_setting('test.code'))->>'status') = 'judge_review',
    'il round vuoto non arriva alla valutazione';
end $$;
select public.skip_round_winner(:'c3');
do $$ begin
  assert (public.get_round_state(current_setting('test.code'))->>'status') = 'reveal',
    'il round vuoto non apre il reveal';
  assert (select sum(score) from public.players where room_code = current_setting('test.code')) =
    current_setting('test.score_before_empty_round')::int, 'il reveal vuoto assegna punti';
end $$;
select set_config('test.uid', :'takeover_uid', false);
select public.next_round(:'c3', 2);
do $$ begin
  assert (select status from public.rooms where code = current_setting('test.code')) = 'ended',
    'la partita non termina dopo il round finale';
end $$;

-- Spareggio: solo i primi a pari punti rispondono; gli altri votano anonimamente.
select pg_temp.as_user(30);
select public.create_room('Finalista A', 'x') as c4 \gset
select public.set_room_background_media(:'c4', 'https://cdn.example.com/rematch.mp3');
select public.set_room_question_packs(:'c4', ARRAY['base', 'friends_night']);
select pg_temp.as_user(31);
select public.join_room(:'c4', 'Finalista B', 'x');
select pg_temp.as_user(32);
select public.join_room(:'c4', 'Giuria A', 'x');
select pg_temp.as_user(33);
select public.join_room(:'c4', 'Giuria B', 'x');
select pg_temp.as_user(30);
select public.start_game(:'c4');
select user_id as c4_judge_uid from public.players
where id = (select current_judge_id from public.rooms where code = :'c4') \gset
reset role;
update public.rooms set total_rounds = 1 where code = :'c4';
update public.players set score = case when user_id in (
  '00000000-0000-0000-0000-000000000030',
  '00000000-0000-0000-0000-000000000031'
) then 5 else 0 end where room_code = :'c4';
set role authenticated;
select set_config('test.code', :'c4', false);
select set_config('test.c4_judge_uid', :'c4_judge_uid', false);
select set_config('test.uid', :'c4_judge_uid', false);
select public.heartbeat_room(:'c4');
select public.submit_round_question(:'c4', 'Domanda prima dello spareggio');
do $$
declare answer_player record;
  state jsonb;
begin
  for answer_player in
    select user_id from public.players
    where room_code = current_setting('test.code')
      and id <> (select current_judge_id from public.rooms where code = current_setting('test.code'))
  loop
    perform set_config('test.uid', answer_player.user_id::text, false);
    perform public.heartbeat_room(current_setting('test.code'));
    perform public.submit_round_answer(current_setting('test.code'), 'Risposta di prova');
  end loop;
  perform set_config('test.uid', current_setting('test.c4_judge_uid'), false);
  state := public.get_round_state(current_setting('test.code'));
  perform public.choose_round_winner(
    current_setting('test.code'), (state->'answers'->0->>'id')::uuid
  );
end $$;
reset role;
update public.players set score = case when user_id in (
  '00000000-0000-0000-0000-000000000030',
  '00000000-0000-0000-0000-000000000031'
) then 5 else 0 end where room_code = :'c4';
set role authenticated;
select set_config('test.uid', '00000000-0000-0000-0000-000000000030', false);
select public.next_round(:'c4', 1);
do $$ begin
  assert (select status from public.rooms where code = current_setting('test.code')) =
    'final_tiebreak_answering', 'il pari in testa non avvia lo spareggio';
end $$;
select pg_temp.as_user(32);
select pg_temp.fails(format(
  'select public.submit_final_tiebreak_answer(%L, %L)', :'c4', 'Non sono in spareggio'
));
select pg_temp.as_user(30);
select public.submit_final_tiebreak_answer(:'c4', 'Risposta finalista A');
select pg_temp.as_user(31);
select public.submit_final_tiebreak_answer(:'c4', 'Risposta finalista B');
select set_config('test.uid', '00000000-0000-0000-0000-000000000032', false);
select (public.get_final_tiebreak_state(:'c4')->'answers'->0->>'id') as c4_answer_id \gset
do $$
declare state jsonb := public.get_final_tiebreak_state(current_setting('test.code'));
begin
  assert state->>'status' = 'voting', 'le risposte finali non aprono la votazione';
  assert jsonb_array_length(state->'answers') = 2, 'la giuria non vede le risposte anonime';
  assert not (state->'answers'->0 ? 'nickname'), 'la giuria vede l''identita prima del voto';
end $$;
select pg_temp.as_user(30);
select pg_temp.fails(format(
  'select public.vote_final_tiebreak(%L, %L)',
  :'c4', :'c4_answer_id'
));
select pg_temp.as_user(32);
select public.vote_final_tiebreak(:'c4', :'c4_answer_id');
select pg_temp.as_user(33);
select public.vote_final_tiebreak(:'c4', :'c4_answer_id');
do $$
declare result jsonb := public.get_final_results(current_setting('test.code'));
begin
  assert result->>'outcome' = 'jury_vote', 'il voto non conclude lo spareggio';
  assert jsonb_array_length(result->'winner_player_ids') = 1,
    'il voto della giuria non assegna un vincitore unico';
  assert result->'highlight'->>'question' = 'Domanda prima dello spareggio',
    'la card finale non recupera la domanda dell''ultima risposta vincente';
  assert result->'highlight'->>'answer' = 'Risposta di prova',
    'la card finale non recupera l''ultima risposta vincente';
end $$;
select pg_temp.as_user(32);
select pg_temp.fails(format('select public.create_rematch_room(%L)', :'c4'));
select pg_temp.as_user(30);
select public.create_rematch_room(:'c4') as rematch_code \gset
select set_config('test.rematch_code', :'rematch_code', false);
do $$
begin
  assert (select status from public.rooms where code = current_setting('test.rematch_code')) = 'lobby',
    'la rivincita non crea una nuova lobby';
  assert (select total_rounds from public.rooms where code = current_setting('test.rematch_code')) = 1,
    'la rivincita non conserva il numero di round';
  assert (select background_media_url from public.rooms where code = current_setting('test.rematch_code')) =
    'https://cdn.example.com/rematch.mp3',
    'la rivincita non conserva la musica';
  assert (select enabled_question_pack_ids from public.rooms where code = current_setting('test.rematch_code')) =
    ARRAY['base', 'friends_night'],
    'la rivincita non conserva i mazzi';
  assert (select user_id from public.players where room_code = current_setting('test.rematch_code')) =
    '00000000-0000-0000-0000-000000000030'::uuid,
    'la rivincita non nomina il vecchio host come nuovo host';
  assert (select host_id from public.rooms where code = current_setting('test.rematch_code')) =
    (select id from public.players where room_code = current_setting('test.rematch_code')),
    'la nuova stanza non assegna l''host';
end $$;

-- Senza una giuria esterna, i pari merito restano co-vincitori.
select pg_temp.as_user(40);
select public.create_room('Finalista C', 'x') as c5 \gset
select pg_temp.as_user(41);
select public.join_room(:'c5', 'Finalista D', 'x');
select pg_temp.as_user(42);
select public.join_room(:'c5', 'Finalista E', 'x');
select pg_temp.as_user(40);
select public.start_game(:'c5');
reset role;
update public.rooms set total_rounds = 1, status = 'reveal' where code = :'c5';
update public.players set score = 1 where room_code = :'c5';
set role authenticated;
select set_config('test.code', :'c5', false);
select set_config('test.uid', '00000000-0000-0000-0000-000000000040', false);
select public.next_round(:'c5', 1);
do $$
declare result jsonb := public.get_final_results(current_setting('test.code'));
begin
  assert result->>'outcome' = 'shared_no_jury',
    'l''assenza di giuria non mantiene il pari merito';
  assert jsonb_array_length(result->'winner_player_ids') = 3,
    'i co-vincitori non includono tutti i giocatori in testa';
  assert result->'highlight' = 'null'::jsonb,
    'una partita senza risposte vincenti deve avere una card senza highlight';
end $$;
\echo TUTTI I TEST SUPERATI
