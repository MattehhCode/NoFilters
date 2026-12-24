create or replace function public.get_final_results(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_tiebreak public.final_tiebreaks;
  v_winners uuid[];
  v_max_score int;
  v_highlight jsonb;
begin
  select * into v_room from public.rooms
    where code = upper(trim(p_code));
  if not found then raise exception 'Stanza non trovata'; end if;
  if not exists (
    select 1 from public.players where room_code = v_room.code and user_id = auth.uid()
  ) then raise exception 'Non fai parte di questa stanza'; end if;
  if v_room.status <> 'ended' then raise exception 'La partita non è ancora finita'; end if;

  select jsonb_build_object('question', g.question, 'answer', a.answer_text)
    into v_highlight
    from public.game_rounds g
    join public.round_answers a
      on a.id = g.winner_answer_id
      and a.room_code = g.room_code
      and a.round_number = g.round_number
    where g.room_code = v_room.code
    order by g.round_number desc
    limit 1;

  select * into v_tiebreak from public.final_tiebreaks where room_code = v_room.code;
  if found then
    v_winners := v_tiebreak.winner_player_ids;
    return jsonb_build_object(
      'winner_player_ids', to_jsonb(v_winners),
      'tiebreak_used', v_tiebreak.question is not null,
      'question', v_tiebreak.question,
      'outcome', v_tiebreak.outcome,
      'highlight', v_highlight
    );
  end if;

  select max(score) into v_max_score from public.players where room_code = v_room.code;
  select array_agg(id order by joined_at) into v_winners
    from public.players where room_code = v_room.code and score = v_max_score;
  return jsonb_build_object(
    'winner_player_ids', to_jsonb(v_winners),
    'tiebreak_used', false,
    'question', null,
    'outcome', 'score',
    'highlight', v_highlight
  );
end $$;

create function public.create_rematch_room(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_host public.players;
  v_new_code text;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;

  select * into v_room from public.rooms
    where code = upper(trim(p_code))
    for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  if v_room.status <> 'ended' then raise exception 'La partita non è ancora finita'; end if;

  select * into v_host from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if not found or v_room.host_id is distinct from v_host.id then
    raise exception 'Solo l''host può avviare la rivincita';
  end if;

  v_new_code := public.create_room(v_host.nickname, v_host.emoji);
  update public.rooms
    set total_rounds = v_room.total_rounds,
        background_media_url = v_room.background_media_url,
        enabled_question_pack_ids = v_room.enabled_question_pack_ids
    where code = v_new_code;

  return v_new_code;
end $$;

revoke execute on function public.create_rematch_room(text)
  from public, anon, authenticated;
grant execute on function public.create_rematch_room(text) to authenticated;
