alter table public.rooms drop constraint rooms_status_check;
alter table public.rooms
  add constraint rooms_status_check
  check (status in ('lobby', 'judge_writing', 'players_answering', 'judge_review', 'reveal', 'ended'));

create table public.game_rounds (
  room_code text not null references public.rooms(code) on delete cascade,
  round_number int not null check (round_number between 1 and 30),
  judge_player_id uuid not null references public.players(id) on delete cascade,
  question text,
  answer_deadline_at timestamptz,
  winner_answer_id uuid,
  primary key (room_code, round_number),
  check (question is null or char_length(question) between 1 and 300)
);

create table public.round_answers (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  round_number int not null,
  player_id uuid not null references public.players(id) on delete cascade,
  answer_text text not null check (char_length(answer_text) between 1 and 500),
  submitted_at timestamptz not null default clock_timestamp(),
  unique (room_code, round_number, player_id),
  foreign key (room_code, round_number)
    references public.game_rounds(room_code, round_number) on delete cascade
);

alter table public.game_rounds
  add constraint game_rounds_winner_answer_fk
  foreign key (winner_answer_id) references public.round_answers(id) on delete set null;

alter table public.game_rounds enable row level security;
alter table public.round_answers enable row level security;
revoke all on public.game_rounds, public.round_answers from anon, authenticated;

create table public.rpc_rate_limits (
  user_id uuid not null,
  action_name text not null,
  window_started_at timestamptz not null,
  request_count int not null default 1,
  primary key (user_id, action_name)
);
alter table public.rpc_rate_limits enable row level security;
revoke all on public.rpc_rate_limits from anon, authenticated;

create function public.check_rpc_rate_limit(p_action text, p_limit int, p_window interval) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row public.rpc_rate_limits;
begin
  if v_uid is null then raise exception 'Non autenticato'; end if;
  select * into v_row from public.rpc_rate_limits
    where user_id = v_uid and action_name = p_action for update;
  if not found then
    insert into public.rpc_rate_limits (user_id, action_name, window_started_at, request_count)
      values (v_uid, p_action, clock_timestamp(), 1);
  elsif v_row.window_started_at <= clock_timestamp() - p_window then
    update public.rpc_rate_limits set window_started_at = clock_timestamp(), request_count = 1
      where user_id = v_uid and action_name = p_action;
  else
    if v_row.request_count >= p_limit then
      raise exception 'Troppe richieste: riprova tra poco';
    end if;
    update public.rpc_rate_limits set request_count = request_count + 1
      where user_id = v_uid and action_name = p_action;
  end if;
end $$;

create function public.sync_answer_phase(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_eligible int;
  v_answered int;
  v_round public.game_rounds;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found or v_room.status <> 'players_answering' then return; end if;

  select * into v_round from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  if not found then raise exception 'Round corrente non inizializzato'; end if;

  select count(*) into v_eligible from public.players
    where room_code = v_room.code
      and id <> v_room.current_judge_id
      and id <> v_round.judge_player_id;
  select count(*) into v_answered from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round;

  if v_answered >= v_eligible or v_round.answer_deadline_at <= clock_timestamp() then
    update public.rooms set status = 'judge_review', last_activity_at = clock_timestamp()
      where code = v_room.code;
  end if;
end $$;

create function public.sync_offline_judge(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_host uuid;
  v_judge_seen timestamptz;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found or v_room.status not in ('judge_writing', 'players_answering', 'judge_review') then return; end if;

  select id into v_host from public.players
    where id = v_room.host_id and last_seen_at >= clock_timestamp() - interval '45 seconds';
  if v_host is null or v_host = v_room.current_judge_id then return; end if;

  select last_seen_at into v_judge_seen from public.players where id = v_room.current_judge_id;
  if v_judge_seen >= clock_timestamp() - interval '45 seconds' then return; end if;

  update public.rooms set current_judge_id = v_host, last_activity_at = clock_timestamp()
    where code = v_room.code;
  delete from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round and player_id = v_host;
  perform public.sync_answer_phase(v_room.code);
end $$;

create or replace function public.start_game(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := public.lock_as_host(upper(trim(p_code)));
  v_judge uuid;
begin
  if v_room.status <> 'lobby' then raise exception 'La partita è già iniziata'; end if;
  if (select count(*) from public.players
      where room_code = v_room.code and last_seen_at >= clock_timestamp() - interval '45 seconds') < 3 then
    raise exception 'Servono almeno 3 giocatori connessi';
  end if;

  insert into public.judge_rotation (room_code, player_id, turn_order)
    select v_room.code, id, row_number() over (order by random())
    from public.players where room_code = v_room.code;
  select player_id into v_judge from public.judge_rotation
    where room_code = v_room.code and turn_order = 1;
  insert into public.game_rounds (room_code, round_number, judge_player_id)
    values (v_room.code, 1, v_judge);
  update public.rooms set status = 'judge_writing', current_round = 1,
    current_judge_id = v_judge, last_activity_at = clock_timestamp()
    where code = v_room.code;
end $$;

create function public.submit_round_question(p_code text, p_question text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
  v_question text := btrim(p_question);
begin
  perform public.check_rpc_rate_limit('submit_question', 10, interval '10 seconds');
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'judge_writing' then raise exception 'La domanda non può essere inviata in questa fase'; end if;
  if v_player <> v_room.current_judge_id then raise exception 'Solo il giudice può scrivere la domanda'; end if;
  if v_question is null or char_length(v_question) not between 1 and 300 then
    raise exception 'La domanda deve contenere da 1 a 300 caratteri';
  end if;

  update public.game_rounds set question = v_question,
    answer_deadline_at = clock_timestamp() + interval '90 seconds'
    where room_code = v_room.code and round_number = v_room.current_round;
  if not found then raise exception 'Round corrente non inizializzato'; end if;
  update public.rooms set status = 'players_answering', last_activity_at = clock_timestamp()
    where code = v_room.code;
end $$;

create function public.submit_round_answer(p_code text, p_answer text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_round public.game_rounds;
  v_player uuid;
  v_answer_id uuid;
  v_answer text := btrim(p_answer);
begin
  perform public.check_rpc_rate_limit('submit_answer', 20, interval '10 seconds');
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'players_answering' then raise exception 'Le risposte sono chiuse'; end if;
  select * into v_round from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  if v_player = v_room.current_judge_id or v_player = v_round.judge_player_id then
    raise exception 'Il giudice non può rispondere';
  end if;
  if v_answer is null or char_length(v_answer) not between 1 and 500 then
    raise exception 'La risposta deve contenere da 1 a 500 caratteri';
  end if;
  if exists (
    select 1 from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round
      and answer_deadline_at <= clock_timestamp()
  ) then
    raise exception 'Il tempo per rispondere è scaduto';
  end if;

  insert into public.round_answers (room_code, round_number, player_id, answer_text)
    values (v_room.code, v_room.current_round, v_player, v_answer)
    returning id into v_answer_id;
  perform public.sync_answer_phase(v_room.code);
  update public.rooms set last_activity_at = clock_timestamp() where code = v_room.code;
  return v_answer_id;
end $$;

create function public.get_round_state(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_round public.game_rounds;
  v_player uuid;
  v_is_judge boolean;
  v_is_host boolean;
  v_judge_online boolean;
  v_answer_count int := 0;
  v_eligible_count int := 0;
  v_my_answer text;
  v_answers jsonb := '[]'::jsonb;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;

  perform public.sync_answer_phase(v_room.code);
  perform public.sync_offline_judge(v_room.code);
  perform public.sync_answer_phase(v_room.code);
  select * into v_room from public.rooms where code = v_room.code;
  select * into v_round from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  if not found then
    return jsonb_build_object('status', v_room.status, 'round', v_room.current_round,
      'is_judge', false, 'is_host', exists (select 1 from public.players where id = v_room.host_id and user_id = auth.uid()),
      'judge_online', false,
      'question', null, 'answer_deadline_at', null, 'remaining_seconds', null,
      'answer_count', 0, 'eligible_count', 0, 'my_answer', null, 'answers', '[]'::jsonb);
  end if;

  v_is_judge := v_room.current_judge_id = v_player;
  v_is_host := exists (select 1 from public.players where id = v_room.host_id and user_id = auth.uid());
  select exists (select 1 from public.players where id = v_room.current_judge_id
    and last_seen_at >= clock_timestamp() - interval '45 seconds') into v_judge_online;
  select count(*) into v_eligible_count from public.players
    where room_code = v_room.code
      and id <> v_round.judge_player_id
      and id <> v_room.current_judge_id;
  select count(*) into v_answer_count from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round;
  select answer_text into v_my_answer from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round and player_id = v_player;

  if v_room.status = 'judge_review' and v_is_judge then
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'text', a.answer_text)
      order by a.submitted_at, a.id), '[]'::jsonb) into v_answers
      from public.round_answers a
      where a.room_code = v_room.code and a.round_number = v_room.current_round;
  elsif v_room.status = 'reveal' or v_room.status = 'ended' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'text', a.answer_text, 'nickname', p.nickname, 'emoji', p.emoji,
      'is_winner', a.id = v_round.winner_answer_id
    ) order by a.submitted_at, a.id), '[]'::jsonb) into v_answers
      from public.round_answers a join public.players p on p.id = a.player_id
      where a.room_code = v_room.code and a.round_number = v_room.current_round;
  end if;

  return jsonb_build_object(
    'status', v_room.status,
    'round', v_room.current_round,
    'is_judge', v_is_judge,
    'is_host', v_is_host,
    'judge_online', v_judge_online,
    'question', v_round.question,
    'answer_deadline_at', v_round.answer_deadline_at,
    'remaining_seconds', case when v_round.answer_deadline_at is null then null
      else greatest(0, ceil(extract(epoch from (v_round.answer_deadline_at - clock_timestamp())))::int) end,
    'answer_count', v_answer_count,
    'eligible_count', v_eligible_count,
    'my_answer', v_my_answer,
    'answers', v_answers
  );
end $$;

create function public.choose_round_winner(p_code text, p_answer_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
  v_winner uuid;
begin
  perform public.check_rpc_rate_limit('choose_winner', 10, interval '10 seconds');
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_player <> v_room.current_judge_id then raise exception 'Solo il giudice può scegliere la risposta vincente'; end if;
  if v_room.status = 'reveal' then return; end if;
  if v_room.status <> 'judge_review' then raise exception 'Le risposte non sono ancora in valutazione'; end if;

  select player_id into v_winner from public.round_answers
    where id = p_answer_id and room_code = v_room.code and round_number = v_room.current_round;
  if v_winner is null then raise exception 'Risposta non valida per questo round'; end if;

  update public.game_rounds set winner_answer_id = p_answer_id
    where room_code = v_room.code and round_number = v_room.current_round;
  update public.players set score = score + 1 where id = v_winner;
  update public.rooms set status = 'reveal', last_activity_at = clock_timestamp()
    where code = v_room.code;
end $$;

create function public.skip_round_winner(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
begin
  perform public.check_rpc_rate_limit('skip_winner', 10, interval '10 seconds');
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_player <> v_room.current_judge_id then raise exception 'Solo il giudice può chiudere la valutazione'; end if;
  if v_room.status = 'reveal' then return; end if;
  if v_room.status <> 'judge_review' then raise exception 'Le risposte non sono ancora in valutazione'; end if;
  if exists (select 1 from public.round_answers
      where room_code = v_room.code and round_number = v_room.current_round) then
    raise exception 'Seleziona una delle risposte disponibili';
  end if;
  update public.rooms set status = 'reveal', last_activity_at = clock_timestamp()
    where code = v_room.code;
end $$;

create or replace function public.next_round(p_code text, p_round int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := public.lock_as_host(upper(trim(p_code)));
  v_count int;
  v_current_order int;
  v_next_judge uuid;
  v_scheduled_judge uuid;
begin
  if v_room.status <> 'reveal' or v_room.current_round <> p_round then return; end if;
  if v_room.current_round >= v_room.total_rounds then
    update public.rooms set status = 'ended', current_judge_id = null,
      last_activity_at = clock_timestamp() where code = v_room.code;
    return;
  end if;

  select count(*) into v_count from public.judge_rotation where room_code = v_room.code;
  select judge_player_id into v_scheduled_judge from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  select turn_order into v_current_order from public.judge_rotation
    where room_code = v_room.code and player_id = v_scheduled_judge;
  select jr.player_id into v_next_judge
    from public.judge_rotation jr join public.players p on p.id = jr.player_id
    where jr.room_code = v_room.code
      and p.last_seen_at >= clock_timestamp() - interval '45 seconds'
    order by case when jr.turn_order > v_current_order then 0 else 1 end, jr.turn_order
    limit 1;
  if v_next_judge is null then raise exception 'Nessun giocatore connesso per continuare'; end if;

  insert into public.game_rounds (room_code, round_number, judge_player_id)
    values (v_room.code, v_room.current_round + 1, v_next_judge);
  update public.rooms set status = 'judge_writing', current_round = v_room.current_round + 1,
    current_judge_id = v_next_judge, last_activity_at = clock_timestamp()
    where code = v_room.code;
end $$;

create or replace function public.view_room_tv(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_round public.game_rounds;
  v_judge jsonb;
  v_players jsonb;
  v_answers jsonb := '[]'::jsonb;
  v_answer_count int := 0;
  v_eligible_count int := 0;
begin
  select * into v_room from public.rooms where tv_token = p_token for update;
  if not found then raise exception 'Schermata TV non valida o stanza eliminata'; end if;
  perform public.sync_answer_phase(v_room.code);
  select * into v_room from public.rooms where code = v_room.code;
  select * into v_round from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;

  select jsonb_build_object('nickname', nickname, 'emoji', emoji) into v_judge
    from public.players where id = v_room.current_judge_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'nickname', p.nickname, 'emoji', p.emoji, 'score', p.score,
    'online', p.last_seen_at >= clock_timestamp() - interval '45 seconds',
    'is_judge', p.id = v_room.current_judge_id
  ) order by p.joined_at), '[]'::jsonb) into v_players
    from public.players p where p.room_code = v_room.code;

  if v_round.round_number is not null then
    select count(*) into v_eligible_count from public.players
      where room_code = v_room.code
        and id <> v_round.judge_player_id
        and id <> v_room.current_judge_id;
    select count(*) into v_answer_count from public.round_answers
      where room_code = v_room.code and round_number = v_room.current_round;
    if v_room.status in ('reveal', 'ended') then
      select coalesce(jsonb_agg(jsonb_build_object(
        'text', a.answer_text, 'nickname', p.nickname, 'emoji', p.emoji,
        'is_winner', a.id = v_round.winner_answer_id
      ) order by a.submitted_at, a.id), '[]'::jsonb) into v_answers
        from public.round_answers a join public.players p on p.id = a.player_id
        where a.room_code = v_room.code and a.round_number = v_room.current_round;
    end if;
  end if;

  return jsonb_build_object(
    'code', v_room.code, 'status', v_room.status,
    'current_round', v_room.current_round, 'total_rounds', v_room.total_rounds,
    'judge', v_judge, 'players', v_players,
    'question', v_round.question,
    'answer_deadline_at', v_round.answer_deadline_at,
    'remaining_seconds', case when v_round.answer_deadline_at is null then null
      else greatest(0, ceil(extract(epoch from (v_round.answer_deadline_at - clock_timestamp())))::int) end,
    'answer_count', v_answer_count, 'eligible_count', v_eligible_count,
    'answers', v_answers
  );
end $$;

revoke execute on function public.check_rpc_rate_limit(text,int,interval),
  public.sync_answer_phase(text), public.sync_offline_judge(text),
  public.submit_round_question(text,text), public.submit_round_answer(text,text), public.get_round_state(text),
  public.choose_round_winner(text,uuid), public.skip_round_winner(text)
  from public, anon, authenticated;
grant execute on function public.submit_round_question(text,text), public.submit_round_answer(text,text),
  public.get_round_state(text), public.choose_round_winner(text,uuid),
  public.skip_round_winner(text) to authenticated;
revoke execute on function public.view_room_tv(uuid) from public, anon, authenticated;
grant execute on function public.view_room_tv(uuid) to anon, authenticated;
