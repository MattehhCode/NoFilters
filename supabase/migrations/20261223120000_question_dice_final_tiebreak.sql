alter table public.rooms drop constraint rooms_status_check;
alter table public.rooms
  add constraint rooms_status_check
  check (status in (
    'lobby', 'judge_writing', 'players_answering', 'judge_review', 'reveal',
    'final_tiebreak_answering', 'final_tiebreak_voting', 'ended'
  ));

create table public.question_cards (
  id text primary key,
  category text not null,
  question text not null check (char_length(question) between 1 and 300)
);

insert into public.question_cards (id, category, question) values
  ('absurd_01', 'Assurdo', 'Quale oggetto di casa sarebbe il peggior compagno di avventure?'),
  ('absurd_02', 'Assurdo', 'Se gli animali potessero parlare, quale sarebbe il piu maleducato?'),
  ('absurd_03', 'Assurdo', 'Quale lavoro sarebbe piu difficile da fare indossando i pattini?'),
  ('absurd_04', 'Assurdo', 'Quale cibo sarebbe piu buffo come nome di una band?'),
  ('absurd_05', 'Assurdo', 'Se dovessi sostituire le mani con due oggetti, cosa sceglieresti?'),
  ('absurd_06', 'Assurdo', 'Quale oggetto sarebbe il piu sospetto se trovato in una tasca?'),
  ('absurd_07', 'Assurdo', 'Quale regola assurda introdurresti per una giornata?'),
  ('absurd_08', 'Assurdo', 'Se un alieno visitasse casa tua, quale oggetto lo confonderebbe di piu?'),
  ('choices_01', 'Scelte impossibili', 'Preferiresti parlare sempre in rima o cantare ogni volta che menti?'),
  ('choices_02', 'Scelte impossibili', 'Sceglieresti una vacanza senza telefono o una settimana senza dolci?'),
  ('choices_03', 'Scelte impossibili', 'Preferiresti poter volare piano o correre velocissimo per un minuto?'),
  ('choices_04', 'Scelte impossibili', 'Quale comodita quotidiana sarebbe piu difficile da abbandonare?'),
  ('choices_05', 'Scelte impossibili', 'Preferiresti avere una colonna sonora o un narratore che ti segue?'),
  ('choices_06', 'Scelte impossibili', 'Quale superpotere sarebbe utile ma completamente inutile da mostrare?'),
  ('choices_07', 'Scelte impossibili', 'Preferiresti cenare sempre a colazione o fare colazione sempre a cena?'),
  ('choices_08', 'Scelte impossibili', 'Quale oggetto porteresti su un isola deserta solo per divertimento?'),
  ('imagination_01', 'Immaginazione', 'In quale epoca storica ti piacerebbe passare un solo giorno?'),
  ('imagination_02', 'Immaginazione', 'Quale creatura inventeresti come mascotte della tua citta?'),
  ('imagination_03', 'Immaginazione', 'Se potessi aprire un negozio strano, cosa venderesti?'),
  ('imagination_04', 'Immaginazione', 'Quale titolo daresti al film della tua ultima settimana?'),
  ('imagination_05', 'Immaginazione', 'Se la tua giornata avesse un livello bonus, quale sarebbe la ricompensa?'),
  ('imagination_06', 'Immaginazione', 'Quale pianeta inventeresti per una vacanza perfetta?'),
  ('imagination_07', 'Immaginazione', 'Quale invenzione renderebbe piu divertente una giornata normale?'),
  ('imagination_08', 'Immaginazione', 'Quale talento improbabile vorresti imparare in un giorno?'),
  ('memories_01', 'Ricordi buffi', 'Quale piccolo imprevisto ti ha fatto ridere di recente?'),
  ('memories_02', 'Ricordi buffi', 'Quale moda passata non avresti mai dovuto seguire?'),
  ('memories_03', 'Ricordi buffi', 'Quale parola pronunciavi male da piccolo?'),
  ('memories_04', 'Ricordi buffi', 'Quale scusa buffa hai usato per arrivare in ritardo?'),
  ('memories_05', 'Ricordi buffi', 'Quale canzone ti mette subito di buon umore?'),
  ('memories_06', 'Ricordi buffi', 'Quale acquisto impulsivo si e rivelato sorprendentemente utile?'),
  ('memories_07', 'Ricordi buffi', 'Quale errore innocente ti ha fatto ridere dopo?'),
  ('memories_08', 'Ricordi buffi', 'Quale gioco o cartone ricordi con piu nostalgia?'),
  ('creative_01', 'Creativita', 'Dai un nome a un profumo che sa di lunedi mattina.'),
  ('creative_02', 'Creativita', 'Inventati uno slogan per vendere una patata molto sicura di se.'),
  ('creative_03', 'Creativita', 'Quale nuovo sport si potrebbe giocare con una scopa?'),
  ('creative_04', 'Creativita', 'Scrivi il titolo di un libro che nessuno dovrebbe pubblicare.'),
  ('creative_05', 'Creativita', 'Quale sarebbe il peggior nome per un ristorante elegante?'),
  ('creative_06', 'Creativita', 'Inventa una festivita e spiega in una frase come si celebra.'),
  ('creative_07', 'Creativita', 'Quale messaggio scriveresti su un cartello in fondo al mare?'),
  ('creative_08', 'Creativita', 'Che nome daresti a un robot che combina solo piccoli pasticci?'),
  ('future_01', 'Futuro', 'Quale tecnologia speri esista tra dieci anni?'),
  ('future_02', 'Futuro', 'Come useresti un giorno libero in una citta completamente nuova?'),
  ('future_03', 'Futuro', 'Quale abilita ti piacerebbe saper fare senza doverla imparare?'),
  ('future_04', 'Futuro', 'Quale tradizione inventeresti per il tuo gruppo di amici?'),
  ('future_05', 'Futuro', 'Se potessi ricevere un consiglio dal te del futuro, su cosa lo chiederesti?'),
  ('future_06', 'Futuro', 'Quale piccola cosa vorresti rendere piu semplice nella vita di tutti i giorni?'),
  ('future_07', 'Futuro', 'Quale posto vorresti visitare almeno una volta?'),
  ('future_08', 'Futuro', 'Che cosa speri di saper festeggiare tra un anno?');

alter table public.game_rounds
  add column question_card_id text references public.question_cards(id),
  add column question_category text;

alter table public.question_cards enable row level security;
revoke all on public.question_cards from anon, authenticated;

create table public.final_tiebreaks (
  room_code text primary key references public.rooms(code) on delete cascade,
  finalist_ids uuid[] not null check (cardinality(finalist_ids) >= 2),
  question_card_id text references public.question_cards(id),
  question text,
  status text not null check (status in ('answering', 'voting', 'ended')),
  answer_deadline_at timestamptz,
  vote_deadline_at timestamptz,
  winner_player_ids uuid[] not null default '{}',
  outcome text not null check (outcome in (
    'answering', 'shared_no_jury', 'shared_no_card', 'shared_no_answers',
    'single_answer', 'voting', 'shared_no_votes', 'shared_vote_tie', 'jury_vote'
  )),
  created_at timestamptz not null default clock_timestamp()
);

create table public.final_tiebreak_answers (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.final_tiebreaks(room_code) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  answer_text text not null check (char_length(answer_text) between 1 and 500),
  submitted_at timestamptz not null default clock_timestamp(),
  unique (room_code, id),
  unique (room_code, player_id)
);

create table public.final_tiebreak_votes (
  room_code text not null references public.final_tiebreaks(room_code) on delete cascade,
  voter_player_id uuid not null references public.players(id) on delete cascade,
  answer_id uuid not null,
  voted_at timestamptz not null default clock_timestamp(),
  primary key (room_code, voter_player_id),
  foreign key (room_code, answer_id)
    references public.final_tiebreak_answers(room_code, id) on delete cascade
);

alter table public.final_tiebreaks enable row level security;
alter table public.final_tiebreak_answers enable row level security;
alter table public.final_tiebreak_votes enable row level security;
revoke all on public.final_tiebreaks, public.final_tiebreak_answers, public.final_tiebreak_votes
  from anon, authenticated;

create function public.roll_question_card(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
  v_card public.question_cards;
begin
  perform public.check_rpc_rate_limit('roll_question', 30, interval '1 minute');
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'judge_writing' or v_player <> v_room.current_judge_id then
    raise exception 'Solo il giudice può lanciare il dado';
  end if;

  select * into v_card from public.question_cards c
    where not exists (
      select 1 from public.game_rounds r
      where r.room_code = v_room.code and r.question_card_id = c.id
    )
    and not exists (
      select 1 from public.final_tiebreaks f
      where f.room_code = v_room.code and f.question_card_id = c.id
    )
    order by random()
    limit 1;
  if not found then raise exception 'Il mazzo delle domande è esaurito per questa partita'; end if;

  update public.game_rounds
    set question_card_id = v_card.id, question_category = v_card.category
    where room_code = v_room.code and round_number = v_room.current_round;
  if not found then raise exception 'Round corrente non inizializzato'; end if;
  update public.rooms set last_activity_at = clock_timestamp() where code = v_room.code;
  return jsonb_build_object('id', v_card.id, 'category', v_card.category, 'question', v_card.question);
end $$;

create or replace function public.next_round(p_code text, p_round int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := public.lock_as_host(upper(trim(p_code)));
  v_count int;
  v_current_order int;
  v_next_judge uuid;
  v_scheduled_judge uuid;
  v_max_score int;
  v_finalists uuid[];
  v_jury_count int;
  v_card public.question_cards;
begin
  if v_room.status <> 'reveal' or v_room.current_round <> p_round then return; end if;
  if v_room.current_round >= v_room.total_rounds then
    select max(score) into v_max_score from public.players where room_code = v_room.code;
    select array_agg(id order by joined_at) into v_finalists
      from public.players where room_code = v_room.code and score = v_max_score;
    if cardinality(v_finalists) = 1 then
      update public.rooms set status = 'ended', current_judge_id = null,
        last_activity_at = clock_timestamp() where code = v_room.code;
      return;
    end if;

    select count(*) into v_jury_count from public.players
      where room_code = v_room.code and not (id = any(v_finalists));
    if v_jury_count = 0 then
      insert into public.final_tiebreaks (
        room_code, finalist_ids, status, winner_player_ids, outcome
      ) values (v_room.code, v_finalists, 'ended', v_finalists, 'shared_no_jury');
      update public.rooms set status = 'ended', current_judge_id = null,
        last_activity_at = clock_timestamp() where code = v_room.code;
      return;
    end if;

    select * into v_card from public.question_cards c
      where not exists (
        select 1 from public.game_rounds r
        where r.room_code = v_room.code and r.question_card_id = c.id
      )
      and not exists (
        select 1 from public.final_tiebreaks f
        where f.room_code = v_room.code and f.question_card_id = c.id
      )
      order by random()
      limit 1;
    if not found then
      insert into public.final_tiebreaks (
        room_code, finalist_ids, status, winner_player_ids, outcome
      ) values (v_room.code, v_finalists, 'ended', v_finalists, 'shared_no_card');
      update public.rooms set status = 'ended', current_judge_id = null,
        last_activity_at = clock_timestamp() where code = v_room.code;
      return;
    end if;

    insert into public.final_tiebreaks (
      room_code, finalist_ids, question_card_id, question, status,
      answer_deadline_at, outcome
    ) values (
      v_room.code, v_finalists, v_card.id, v_card.question, 'answering',
      clock_timestamp() + interval '90 seconds', 'answering'
    );
    update public.rooms set status = 'final_tiebreak_answering', current_judge_id = null,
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

create function public.sync_final_tiebreak(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_tiebreak public.final_tiebreaks;
  v_answer_count int;
  v_expected_answers int;
  v_vote_count int;
  v_eligible_votes int;
  v_max_votes int;
  v_winners uuid[];
begin
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found or v_room.status not in ('final_tiebreak_answering', 'final_tiebreak_voting') then
    return;
  end if;
  select * into v_tiebreak from public.final_tiebreaks
    where room_code = v_room.code for update;
  if not found or v_tiebreak.status = 'ended' then return; end if;

  if v_tiebreak.status = 'answering' then
    select count(*) into v_answer_count from public.final_tiebreak_answers
      where room_code = v_room.code and player_id = any(v_tiebreak.finalist_ids);
    v_expected_answers := cardinality(v_tiebreak.finalist_ids);
    if v_answer_count < v_expected_answers
      and v_tiebreak.answer_deadline_at > clock_timestamp() then return;
    end if;

    if v_answer_count = 0 then
      update public.final_tiebreaks set status = 'ended',
        winner_player_ids = finalist_ids, outcome = 'shared_no_answers'
        where room_code = v_room.code;
      update public.rooms set status = 'ended', current_judge_id = null,
        last_activity_at = clock_timestamp() where code = v_room.code;
      return;
    elsif v_answer_count = 1 then
      select array_agg(player_id) into v_winners from public.final_tiebreak_answers
        where room_code = v_room.code;
      update public.final_tiebreaks set status = 'ended',
        winner_player_ids = v_winners, outcome = 'single_answer'
        where room_code = v_room.code;
      update public.rooms set status = 'ended', current_judge_id = null,
        last_activity_at = clock_timestamp() where code = v_room.code;
      return;
    end if;

    update public.final_tiebreaks set status = 'voting',
      vote_deadline_at = clock_timestamp() + interval '60 seconds',
      outcome = 'voting'
      where room_code = v_room.code;
    update public.rooms set status = 'final_tiebreak_voting',
      last_activity_at = clock_timestamp() where code = v_room.code;
    return;
  end if;

  select count(*) into v_eligible_votes from public.players
    where room_code = v_room.code and not (id = any(v_tiebreak.finalist_ids));
  select count(*) into v_vote_count from public.final_tiebreak_votes
    where room_code = v_room.code;
  if v_vote_count < v_eligible_votes and v_tiebreak.vote_deadline_at > clock_timestamp() then
    return;
  end if;

  if v_vote_count = 0 then
    v_winners := v_tiebreak.finalist_ids;
  else
    select max(votes) into v_max_votes
      from (
        select count(*) as votes
        from public.final_tiebreak_votes
        where room_code = v_room.code
        group by answer_id
      ) tally;
    select array_agg(a.player_id order by a.player_id) into v_winners
      from public.final_tiebreak_answers a
      join (
        select answer_id, count(*) as votes
        from public.final_tiebreak_votes
        where room_code = v_room.code
        group by answer_id
      ) tally on tally.answer_id = a.id
      where a.room_code = v_room.code and tally.votes = v_max_votes;
  end if;

  update public.final_tiebreaks set status = 'ended',
    winner_player_ids = v_winners,
    outcome = case
      when v_vote_count = 0 then 'shared_no_votes'
      when cardinality(v_winners) = 1 then 'jury_vote'
      else 'shared_vote_tie'
    end
    where room_code = v_room.code;
  update public.rooms set status = 'ended', current_judge_id = null,
    last_activity_at = clock_timestamp() where code = v_room.code;
end $$;

create function public.submit_final_tiebreak_answer(p_code text, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_tiebreak public.final_tiebreaks;
  v_player uuid;
  v_answer text := btrim(p_answer);
begin
  perform public.check_rpc_rate_limit('final_tiebreak_answer', 10, interval '10 seconds');
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  select * into v_tiebreak from public.final_tiebreaks
    where room_code = v_room.code for update;
  if not found or v_tiebreak.status <> 'answering'
    or v_tiebreak.answer_deadline_at <= clock_timestamp() then
    raise exception 'Il tempo per lo spareggio è scaduto';
  end if;
  if not (v_player = any(v_tiebreak.finalist_ids)) then
    raise exception 'Solo chi è in pari per il primo posto può rispondere';
  end if;
  if v_answer is null or char_length(v_answer) not between 1 and 500 then
    raise exception 'La risposta deve contenere da 1 a 500 caratteri';
  end if;
  insert into public.final_tiebreak_answers (room_code, player_id, answer_text)
    values (v_room.code, v_player, v_answer);
  perform public.sync_final_tiebreak(v_room.code);
end $$;

create function public.vote_final_tiebreak(p_code text, p_answer_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_tiebreak public.final_tiebreaks;
  v_player uuid;
begin
  perform public.check_rpc_rate_limit('final_tiebreak_vote', 10, interval '10 seconds');
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if exists (
    select 1 from public.final_tiebreak_votes
    where room_code = v_room.code and voter_player_id = v_player
  ) then return; end if;

  select * into v_tiebreak from public.final_tiebreaks
    where room_code = v_room.code for update;
  if not found or v_tiebreak.status <> 'voting'
    or v_tiebreak.vote_deadline_at <= clock_timestamp() then
    raise exception 'La votazione dello spareggio è chiusa';
  end if;
  if v_player = any(v_tiebreak.finalist_ids) then
    raise exception 'Chi è in spareggio non può votare';
  end if;
  if not exists (
    select 1 from public.final_tiebreak_answers
    where room_code = v_room.code and id = p_answer_id
  ) then raise exception 'Risposta non valida per lo spareggio'; end if;

  insert into public.final_tiebreak_votes (room_code, voter_player_id, answer_id)
    values (v_room.code, v_player, p_answer_id);
  perform public.sync_final_tiebreak(v_room.code);
end $$;

create function public.get_final_tiebreak_state(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_tiebreak public.final_tiebreaks;
  v_player uuid;
  v_is_finalist boolean;
  v_answers jsonb := '[]'::jsonb;
  v_my_answer text;
  v_my_vote uuid;
  v_answer_count int;
  v_eligible_votes int;
  v_vote_count int;
  v_deadline timestamptz;
begin
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;

  perform public.sync_final_tiebreak(v_room.code);
  select * into v_room from public.rooms where code = v_room.code;
  select * into v_tiebreak from public.final_tiebreaks where room_code = v_room.code;
  if not found then raise exception 'Nessuno spareggio in corso'; end if;
  v_is_finalist := v_player = any(v_tiebreak.finalist_ids);
  select answer_text into v_my_answer from public.final_tiebreak_answers
    where room_code = v_room.code and player_id = v_player;
  select answer_id into v_my_vote from public.final_tiebreak_votes
    where room_code = v_room.code and voter_player_id = v_player;
  select count(*) into v_answer_count from public.final_tiebreak_answers
    where room_code = v_room.code;
  select count(*) into v_eligible_votes from public.players
    where room_code = v_room.code and not (id = any(v_tiebreak.finalist_ids));
  select count(*) into v_vote_count from public.final_tiebreak_votes
    where room_code = v_room.code;

  if v_tiebreak.status = 'voting' and not v_is_finalist then
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'text', a.answer_text)
      order by a.submitted_at, a.id), '[]'::jsonb) into v_answers
      from public.final_tiebreak_answers a where a.room_code = v_room.code;
  elsif v_tiebreak.status = 'ended' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'text', a.answer_text, 'nickname', p.nickname,
      'emoji', p.emoji, 'is_winner', p.id = any(v_tiebreak.winner_player_ids)
    ) order by a.submitted_at, a.id), '[]'::jsonb) into v_answers
      from public.final_tiebreak_answers a
      join public.players p on p.id = a.player_id
      where a.room_code = v_room.code;
  end if;

  v_deadline := case when v_tiebreak.status = 'answering'
    then v_tiebreak.answer_deadline_at else v_tiebreak.vote_deadline_at end;
  return jsonb_build_object(
    'status', v_tiebreak.status,
    'room_status', v_room.status,
    'question', v_tiebreak.question,
    'is_finalist', v_is_finalist,
    'my_answer', v_my_answer,
    'my_vote_answer_id', v_my_vote,
    'answer_count', v_answer_count,
    'eligible_answer_count', cardinality(v_tiebreak.finalist_ids),
    'vote_count', v_vote_count,
    'eligible_vote_count', v_eligible_votes,
    'remaining_seconds', case when v_deadline is null then null
      else greatest(0, ceil(extract(epoch from (v_deadline - clock_timestamp())))::int) end,
    'answers', v_answers,
    'winner_player_ids', to_jsonb(v_tiebreak.winner_player_ids),
    'outcome', v_tiebreak.outcome
  );
end $$;

create function public.get_final_results(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_tiebreak public.final_tiebreaks;
  v_winners uuid[];
  v_max_score int;
begin
  select * into v_room from public.rooms
    where code = upper(trim(p_code));
  if not found then raise exception 'Stanza non trovata'; end if;
  if not exists (
    select 1 from public.players where room_code = v_room.code and user_id = auth.uid()
  ) then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'ended' then raise exception 'La partita non è ancora finita'; end if;

  select * into v_tiebreak from public.final_tiebreaks where room_code = v_room.code;
  if found then
    v_winners := v_tiebreak.winner_player_ids;
    return jsonb_build_object(
      'winner_player_ids', to_jsonb(v_winners),
      'tiebreak_used', v_tiebreak.question is not null,
      'question', v_tiebreak.question,
      'outcome', v_tiebreak.outcome
    );
  end if;

  select max(score) into v_max_score from public.players where room_code = v_room.code;
  select array_agg(id order by joined_at) into v_winners
    from public.players where room_code = v_room.code and score = v_max_score;
  return jsonb_build_object(
    'winner_player_ids', to_jsonb(v_winners),
    'tiebreak_used', false,
    'question', null,
    'outcome', 'score'
  );
end $$;

revoke execute on function public.roll_question_card(text),
  public.sync_final_tiebreak(text),
  public.submit_final_tiebreak_answer(text, text),
  public.vote_final_tiebreak(text, uuid),
  public.get_final_tiebreak_state(text),
  public.get_final_results(text)
  from public, anon, authenticated;
grant execute on function public.roll_question_card(text),
  public.submit_final_tiebreak_answer(text, text),
  public.vote_final_tiebreak(text, uuid),
  public.get_final_tiebreak_state(text),
  public.get_final_results(text)
  to authenticated;

create or replace function public.view_room_tv(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_round public.game_rounds;
  v_tiebreak public.final_tiebreaks;
  v_judge jsonb;
  v_players jsonb;
  v_answers jsonb := '[]'::jsonb;
  v_final_tiebreak jsonb := null;
  v_final_winner_ids uuid[] := '{}';
  v_answer_count int := 0;
  v_eligible_count int := 0;
  v_vote_count int := 0;
  v_eligible_vote_count int := 0;
  v_max_score int;
begin
  select * into v_room from public.rooms where tv_token = p_token for update;
  if not found then raise exception 'Schermata TV non valida o stanza eliminata'; end if;
  perform public.sync_answer_phase(v_room.code);
  perform public.sync_final_tiebreak(v_room.code);
  select * into v_room from public.rooms where code = v_room.code;
  select * into v_round from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  select * into v_tiebreak from public.final_tiebreaks where room_code = v_room.code;

  select jsonb_build_object('nickname', nickname, 'emoji', emoji) into v_judge
    from public.players where id = v_room.current_judge_id;

  if v_tiebreak.room_code is not null and v_tiebreak.status = 'ended' then
    v_final_winner_ids := v_tiebreak.winner_player_ids;
  else
    select max(score) into v_max_score from public.players where room_code = v_room.code;
    select coalesce(array_agg(id order by joined_at), '{}') into v_final_winner_ids
      from public.players where room_code = v_room.code and score = v_max_score;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'nickname', p.nickname, 'emoji', p.emoji, 'score', p.score,
    'online', p.last_seen_at >= clock_timestamp() - interval '45 seconds',
    'is_judge', p.id = v_room.current_judge_id,
    'is_final_winner', p.id = any(v_final_winner_ids)
  ) order by p.joined_at), '[]'::jsonb) into v_players
    from public.players p where p.room_code = v_room.code;

  if v_tiebreak.room_code is not null then
    select count(*) into v_answer_count from public.final_tiebreak_answers
      where room_code = v_room.code;
    select count(*) into v_vote_count from public.final_tiebreak_votes
      where room_code = v_room.code;
    select count(*) into v_eligible_vote_count from public.players
      where room_code = v_room.code and not (id = any(v_tiebreak.finalist_ids));
    if v_tiebreak.status = 'voting' then
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'text', answer_text)
        order by submitted_at, id), '[]'::jsonb) into v_answers
        from public.final_tiebreak_answers where room_code = v_room.code;
    elsif v_tiebreak.status = 'ended' then
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'text', a.answer_text, 'nickname', p.nickname,
        'emoji', p.emoji, 'is_winner', p.id = any(v_tiebreak.winner_player_ids)
      ) order by a.submitted_at, a.id), '[]'::jsonb) into v_answers
        from public.final_tiebreak_answers a
        join public.players p on p.id = a.player_id
        where a.room_code = v_room.code;
    end if;
    v_final_tiebreak := jsonb_build_object(
      'status', v_tiebreak.status,
      'question', v_tiebreak.question,
      'answer_count', v_answer_count,
      'eligible_answer_count', cardinality(v_tiebreak.finalist_ids),
      'vote_count', v_vote_count,
      'eligible_vote_count', v_eligible_vote_count,
      'remaining_seconds', case
        when v_tiebreak.status = 'answering' then greatest(
          0, ceil(extract(epoch from (v_tiebreak.answer_deadline_at - clock_timestamp())))::int
        )
        when v_tiebreak.status = 'voting' then greatest(
          0, ceil(extract(epoch from (v_tiebreak.vote_deadline_at - clock_timestamp())))::int
        )
        else null
      end,
      'answers', v_answers,
      'outcome', v_tiebreak.outcome
    );
  end if;

  if v_round.round_number is not null and v_room.status not in (
    'final_tiebreak_answering', 'final_tiebreak_voting'
  ) then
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
    'background_media_url', v_room.background_media_url,
    'judge', v_judge, 'players', v_players,
    'question', case when v_tiebreak.room_code is not null
      then v_tiebreak.question else v_round.question end,
    'answer_deadline_at', v_round.answer_deadline_at,
    'remaining_seconds', case when v_round.answer_deadline_at is null then null
      else greatest(0, ceil(extract(epoch from (v_round.answer_deadline_at - clock_timestamp())))::int) end,
    'answer_count', v_answer_count, 'eligible_count', v_eligible_count,
    'answers', v_answers,
    'final_tiebreak', v_final_tiebreak,
    'final_winner_ids', to_jsonb(v_final_winner_ids)
  );
end $$;
