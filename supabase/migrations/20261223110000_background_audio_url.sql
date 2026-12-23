alter table public.rooms
  add column background_audio_url text
    check (
      background_audio_url is null or (
        char_length(background_audio_url) between 1 and 2048
        and background_audio_url ~ '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$'
        and lower(background_audio_url) !~ '^https://([^/?#]*\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)([/:?#]|$)'
      )
    );

create function public.set_room_background_audio(p_code text, p_audio_url text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
  v_audio_url text := nullif(btrim(p_audio_url), '');
begin
  select * into v_room
    from public.rooms
    where code = upper(trim(p_code))
    for update;
  if not found then raise exception 'Stanza non trovata'; end if;

  select id into v_player
    from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;
  if v_player is distinct from v_room.host_id then
    raise exception 'Solo l''host può cambiare l''audio';
  end if;
  if v_audio_url is not null and (
    char_length(v_audio_url) > 2048
    or v_audio_url !~ '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$'
    or lower(v_audio_url) ~ '^https://([^/?#]*\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)([/:?#]|$)'
  ) then
    raise exception 'Inserisci un link HTTPS diretto a un file audio, non una pagina YouTube';
  end if;

  update public.rooms set background_audio_url = v_audio_url where code = v_room.code;
end $$;

revoke execute on function public.set_room_background_audio(text, text)
  from public, anon, authenticated;
grant execute on function public.set_room_background_audio(text, text) to authenticated;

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
    'background_audio_url', v_room.background_audio_url,
    'judge', v_judge, 'players', v_players,
    'question', v_round.question,
    'answer_deadline_at', v_round.answer_deadline_at,
    'remaining_seconds', case when v_round.answer_deadline_at is null then null
      else greatest(0, ceil(extract(epoch from (v_round.answer_deadline_at - clock_timestamp())))::int) end,
    'answer_count', v_answer_count, 'eligible_count', v_eligible_count,
    'answers', v_answers
  );
end $$;

drop function public.set_room_youtube_video(text, text);
alter table public.rooms drop column youtube_video_id;
