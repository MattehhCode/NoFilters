create table public.question_packs (
  id text primary key,
  name text not null,
  description text not null,
  is_free boolean not null default false,
  is_active boolean not null default true
);

insert into public.question_packs (id, name, description, is_free) values
  ('base', 'Mazzo base', 'Le domande originali incluse per tutti.', true),
  ('friends_night', 'Serata tra amici', 'Domande originali per feste, amicizie e situazioni imbarazzanti.', true);

alter table public.question_cards
  add column pack_id text not null default 'base'
    references public.question_packs(id);

insert into public.question_cards (id, category, question, pack_id) values
  ('friends_01', 'Serata tra amici', 'Quale regola inventeresti per rendere epica una cena tra amici?', 'friends_night'),
  ('friends_02', 'Serata tra amici', 'Quale oggetto portato a una festa diventerebbe subito il protagonista?', 'friends_night'),
  ('friends_03', 'Serata tra amici', 'Quale sarebbe il nome perfetto per la chat del vostro gruppo?', 'friends_night'),
  ('friends_04', 'Serata tra amici', 'Quale talento inutile ti renderebbe famoso tra i tuoi amici?', 'friends_night'),
  ('friends_05', 'Serata tra amici', 'Quale scusa useresti per lasciare una festa senza salutare tutti?', 'friends_night'),
  ('friends_06', 'Serata tra amici', 'Chi del gruppo sopravviverebbe meglio a una giornata senza telefono, e perché?', 'friends_night'),
  ('friends_07', 'Serata tra amici', 'Quale premio assurdo assegneresti alla persona più puntuale del gruppo?', 'friends_night'),
  ('friends_08', 'Serata tra amici', 'Quale canzone dovrebbe partire ogni volta che entri in una stanza?', 'friends_night'),
  ('friends_09', 'Serata tra amici', 'Quale piccolo segreto innocente riveleresti per far ridere tutti?', 'friends_night'),
  ('friends_10', 'Serata tra amici', 'Come chiameresti una vacanza organizzata all''ultimo minuto?', 'friends_night'),
  ('friends_11', 'Serata tra amici', 'Quale sarebbe il peggior compito da assegnare al più competitivo del gruppo?', 'friends_night'),
  ('friends_12', 'Serata tra amici', 'Che cosa non dovrebbe mai mancare nella vostra serata ideale?', 'friends_night'),
  ('friends_13', 'Serata tra amici', 'Quale messaggio manderesti al gruppo se diventassi famoso domani?', 'friends_night'),
  ('friends_14', 'Serata tra amici', 'Chi del gruppo sceglierebbe il piano più improbabile per risolvere un problema?', 'friends_night'),
  ('friends_15', 'Serata tra amici', 'Quale oggetto comune useresti come trofeo del vostro gruppo?', 'friends_night'),
  ('friends_16', 'Serata tra amici', 'Quale attività tranquilla diventerebbe una gara nel vostro gruppo?', 'friends_night'),
  ('friends_17', 'Serata tra amici', 'Quale titolo daresti al documentario sulla vostra ultima uscita?', 'friends_night'),
  ('friends_18', 'Serata tra amici', 'Quale promessa divertente fareste tutti insieme per una settimana?', 'friends_night'),
  ('friends_19', 'Serata tra amici', 'Quale abitudine buffa del gruppo meriterebbe una celebrazione annuale?', 'friends_night'),
  ('friends_20', 'Serata tra amici', 'Se il vostro gruppo aprisse un locale, quale sarebbe la sua specialità?', 'friends_night'),
  ('friends_21', 'Serata tra amici', 'Quale imprevisto trasformerebbe una serata normale in una storia memorabile?', 'friends_night'),
  ('friends_22', 'Serata tra amici', 'Chi del gruppo sarebbe il miglior presentatore di un quiz inventato al momento?', 'friends_night'),
  ('friends_23', 'Serata tra amici', 'Quale oggetto porteresti su un''isola deserta per far divertire tutto il gruppo?', 'friends_night'),
  ('friends_24', 'Serata tra amici', 'Quale motto dovrebbe rappresentare il vostro gruppo?', 'friends_night');

alter table public.rooms
  add column enabled_question_pack_ids text[] not null default array['base']::text[],
  add constraint rooms_question_pack_ids_check
    check (cardinality(enabled_question_pack_ids) > 0
      and 'base' = any(enabled_question_pack_ids));

create table public.user_pack_entitlements (
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_id text not null references public.question_packs(id) on delete cascade,
  granted_at timestamptz not null default clock_timestamp(),
  primary key (user_id, pack_id)
);

alter table public.question_packs enable row level security;
alter table public.user_pack_entitlements enable row level security;
revoke all on public.question_packs, public.user_pack_entitlements from anon, authenticated;

create table public.room_power_usage (
  room_code text not null references public.rooms(code) on delete cascade,
  power_key text not null check (power_key in ('reroll', 'time_extension')),
  player_id uuid not null references public.players(id) on delete cascade,
  used_at timestamptz not null default clock_timestamp(),
  primary key (room_code, power_key)
);

create table public.player_power_usage (
  room_code text not null references public.rooms(code) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  power_key text not null check (power_key = 'second_chance'),
  used_at timestamptz not null default clock_timestamp(),
  primary key (room_code, player_id, power_key)
);

alter table public.room_power_usage enable row level security;
alter table public.player_power_usage enable row level security;
revoke all on public.room_power_usage, public.player_power_usage from anon, authenticated;

create function public.can_use_question_pack(p_pack_id text, p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.question_packs p
    where p.id = p_pack_id and p.is_active
      and (
        p.is_free
        or exists (
          select 1
          from public.user_pack_entitlements e
          join auth.users u on u.id = e.user_id
          where e.user_id = p_user_id
            and e.pack_id = p.id
            and u.email_confirmed_at is not null
            and not u.is_anonymous
        )
      )
  );
$$;

create function public.get_question_pack_catalog() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'description', p.description,
      'is_free', p.is_free,
      'is_available', public.can_use_question_pack(p.id, auth.uid())
    ) order by p.is_free desc, p.name)
    from public.question_packs p
    where p.is_active
  ), '[]'::jsonb);
end $$;

create function public.set_room_question_packs(p_code text, p_pack_ids text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := public.lock_as_host(upper(trim(p_code)));
  v_unique_count int;
begin
  perform public.check_rpc_rate_limit('set_question_packs', 10, interval '1 minute');
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  if v_room.status <> 'lobby' then raise exception 'I mazzi si scelgono solo nella lobby'; end if;
  if p_pack_ids is null or cardinality(p_pack_ids) = 0
    or cardinality(p_pack_ids) > 10 or not ('base' = any(p_pack_ids)) then
    raise exception 'Seleziona il mazzo base e al massimo altri nove mazzi';
  end if;
  select count(distinct pack_id) into v_unique_count
    from unnest(p_pack_ids) as packs(pack_id);
  if v_unique_count <> cardinality(p_pack_ids) then
    raise exception 'Un mazzo è stato selezionato più di una volta';
  end if;
  if exists (
    select 1 from unnest(p_pack_ids) as selected(pack_id)
    where not public.can_use_question_pack(selected.pack_id, auth.uid())
  ) then
    raise exception 'Non possiedi uno dei mazzi selezionati o l''account non è verificato';
  end if;

  update public.rooms set enabled_question_pack_ids = p_pack_ids,
    last_activity_at = clock_timestamp()
    where code = v_room.code;
end $$;

create or replace function public.roll_question_card(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
  v_card public.question_cards;
  v_previous_card_id text;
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

  select question_card_id into v_previous_card_id from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  if v_previous_card_id is not null then
    insert into public.room_power_usage (room_code, power_key, player_id)
      values (v_room.code, 'reroll', v_player)
      on conflict do nothing;
    if not found then raise exception 'Il rilancio del dado è già stato usato in questa partita'; end if;
  end if;

  select * into v_card from public.question_cards c
    where c.pack_id = any(v_room.enabled_question_pack_ids)
      and not exists (
        select 1 from public.game_rounds r
        where r.room_code = v_room.code and r.question_card_id = c.id
      )
      and not exists (
        select 1 from public.final_tiebreaks f
        where f.room_code = v_room.code and f.question_card_id = c.id
      )
    order by random()
    limit 1;
  if not found then raise exception 'I mazzi selezionati sono esauriti per questa partita'; end if;

  update public.game_rounds
    set question_card_id = v_card.id, question_category = v_card.category
    where room_code = v_room.code and round_number = v_room.current_round;
  if not found then raise exception 'Round corrente non inizializzato'; end if;
  update public.rooms set last_activity_at = clock_timestamp() where code = v_room.code;
  return jsonb_build_object(
    'id', v_card.id,
    'category', v_card.category,
    'question', v_card.question
  );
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
      where c.pack_id = any(v_room.enabled_question_pack_ids)
        and not exists (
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

create function public.edit_round_answer(p_code text, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_round public.game_rounds;
  v_player uuid;
  v_answer text := btrim(p_answer);
begin
  perform public.check_rpc_rate_limit('edit_round_answer', 5, interval '1 minute');
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'players_answering' then raise exception 'Le risposte sono chiuse'; end if;
  if v_player = v_room.current_judge_id then raise exception 'Il giudice non può rispondere'; end if;
  select * into v_round from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round;
  if not found or v_player = v_round.judge_player_id then
    raise exception 'Il giudice non può rispondere';
  end if;
  if v_round.answer_deadline_at <= clock_timestamp() then
    raise exception 'Il tempo per modificare la risposta è scaduto';
  end if;
  if v_answer is null or char_length(v_answer) not between 1 and 500 then
    raise exception 'La risposta deve contenere da 1 a 500 caratteri';
  end if;
  if not exists (
    select 1 from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round and player_id = v_player
  ) then raise exception 'Invia prima una risposta'; end if;

  insert into public.player_power_usage (room_code, player_id, power_key)
    values (v_room.code, v_player, 'second_chance')
    on conflict do nothing;
  if not found then raise exception 'La seconda chance è già stata usata in questa partita'; end if;

  update public.round_answers set answer_text = v_answer, submitted_at = clock_timestamp()
    where room_code = v_room.code and round_number = v_room.current_round and player_id = v_player;
  update public.rooms set last_activity_at = clock_timestamp() where code = v_room.code;
end $$;

create function public.extend_answer_time(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
begin
  perform public.check_rpc_rate_limit('extend_answer_time', 5, interval '1 minute');
  select * into v_room from public.rooms
    where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'players_answering' or v_player <> v_room.current_judge_id then
    raise exception 'Solo il giudice può aggiungere tempo durante le risposte';
  end if;
  if not exists (
    select 1 from public.game_rounds
    where room_code = v_room.code and round_number = v_room.current_round
      and answer_deadline_at > clock_timestamp()
  ) then raise exception 'Il timer è già scaduto'; end if;

  insert into public.room_power_usage (room_code, power_key, player_id)
    values (v_room.code, 'time_extension', v_player)
    on conflict do nothing;
  if not found then raise exception 'Il tempo extra è già stato usato in questa partita'; end if;

  update public.game_rounds set answer_deadline_at = answer_deadline_at + interval '15 seconds'
    where room_code = v_room.code and round_number = v_room.current_round;
  update public.rooms set last_activity_at = clock_timestamp() where code = v_room.code;
end $$;

create or replace function public.get_round_state(p_code text) returns jsonb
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
  v_can_reroll boolean := false;
  v_can_extend boolean := false;
  v_can_edit_answer boolean := false;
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
      'is_judge', false, 'is_host', exists (
        select 1 from public.players where id = v_room.host_id and user_id = auth.uid()
      ), 'judge_online', false,
      'question', null, 'answer_deadline_at', null, 'remaining_seconds', null,
      'answer_count', 0, 'eligible_count', 0, 'my_answer', null, 'answers', '[]'::jsonb,
      'question_category', null, 'can_reroll_question', false,
      'can_extend_time', false, 'can_edit_answer', false);
  end if;

  v_is_judge := v_room.current_judge_id = v_player;
  v_is_host := exists (
    select 1 from public.players where id = v_room.host_id and user_id = auth.uid()
  );
  select exists (
    select 1 from public.players where id = v_room.current_judge_id
      and last_seen_at >= clock_timestamp() - interval '45 seconds'
  ) into v_judge_online;
  select count(*) into v_eligible_count from public.players
    where room_code = v_room.code
      and id <> v_round.judge_player_id
      and id <> v_room.current_judge_id;
  select count(*) into v_answer_count from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round;
  select answer_text into v_my_answer from public.round_answers
    where room_code = v_room.code and round_number = v_room.current_round and player_id = v_player;

  v_can_reroll := v_room.status = 'judge_writing' and v_is_judge
    and v_round.question_card_id is not null
    and not exists (
      select 1 from public.room_power_usage
      where room_code = v_room.code and power_key = 'reroll'
    );
  v_can_extend := v_room.status = 'players_answering' and v_is_judge
    and not exists (
      select 1 from public.room_power_usage
      where room_code = v_room.code and power_key = 'time_extension'
    );
  v_can_edit_answer := v_room.status = 'players_answering' and not v_is_judge
    and v_my_answer is not null
    and not exists (
      select 1 from public.player_power_usage
      where room_code = v_room.code and player_id = v_player and power_key = 'second_chance'
    );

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
    'answers', v_answers,
    'question_category', v_round.question_category,
    'can_reroll_question', v_can_reroll,
    'can_extend_time', v_can_extend,
    'can_edit_answer', v_can_edit_answer
  );
end $$;

revoke execute on function public.can_use_question_pack(text, uuid),
  public.get_question_pack_catalog(),
  public.set_room_question_packs(text, text[]),
  public.edit_round_answer(text, text),
  public.extend_answer_time(text)
  from public, anon, authenticated;
grant execute on function public.get_question_pack_catalog(),
  public.set_room_question_packs(text, text[]),
  public.edit_round_answer(text, text),
  public.extend_answer_time(text)
  to authenticated;

revoke execute on function public.roll_question_card(text),
  public.next_round(text, int),
  public.get_round_state(text)
  from public, anon, authenticated;
grant execute on function public.roll_question_card(text),
  public.next_round(text, int),
  public.get_round_state(text)
  to authenticated;
