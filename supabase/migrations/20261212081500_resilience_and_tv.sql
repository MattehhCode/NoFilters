alter table public.rooms
  add column tv_token uuid not null default gen_random_uuid() unique,
  add column last_activity_at timestamptz not null default now();

alter table public.players
  add column last_seen_at timestamptz not null default now();

create function public.heartbeat_room(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
  v_host_seen timestamptz;
  v_new_host uuid;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found then raise exception 'Stanza non trovata'; end if;

  select id into v_player from public.players
    where room_code = v_room.code and user_id = auth.uid();
  if v_player is null then raise exception 'Non fai parte di questa stanza'; end if;

  update public.players set last_seen_at = clock_timestamp() where id = v_player;

  select last_seen_at into v_host_seen from public.players where id = v_room.host_id;
  if v_host_seen is null or v_host_seen < clock_timestamp() - interval '45 seconds' then
    select id into v_new_host from public.players
      where room_code = v_room.code
        and last_seen_at >= clock_timestamp() - interval '45 seconds'
      order by joined_at, id limit 1;
  end if;

  update public.rooms set
    host_id = coalesce(v_new_host, host_id),
    last_activity_at = case
      when last_activity_at < clock_timestamp() - interval '5 minutes' then clock_timestamp()
      else last_activity_at
    end
    where code = v_room.code;
end $$;

create or replace function public.start_game(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_room public.rooms := public.lock_as_host(p_code);
begin
  if v_room.status <> 'lobby' then raise exception 'La partita è già iniziata'; end if;
  if (select count(*) from public.players
      where room_code = p_code and last_seen_at >= clock_timestamp() - interval '45 seconds') < 3 then
    raise exception 'Servono almeno 3 giocatori connessi';
  end if;
  insert into public.judge_rotation (room_code, player_id, turn_order)
    select p_code, id, row_number() over (order by random())
    from public.players where room_code = p_code;
  update public.rooms set status = 'judge_writing', current_round = 1,
    current_judge_id = (select player_id from public.judge_rotation where room_code = p_code and turn_order = 1),
    last_activity_at = clock_timestamp()
    where code = p_code;
end $$;

create or replace function public.next_round(p_code text, p_round int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := public.lock_as_host(p_code);
  v_current_order int;
  v_next_judge uuid;
begin
  if v_room.status <> 'judge_writing' or v_room.current_round <> p_round then return; end if;
  if v_room.current_round >= v_room.total_rounds then
    update public.rooms set status = 'ended', current_judge_id = null,
      last_activity_at = clock_timestamp() where code = p_code;
    return;
  end if;

  select turn_order into v_current_order from public.judge_rotation
    where room_code = p_code and player_id = v_room.current_judge_id;
  select jr.player_id into v_next_judge
    from public.judge_rotation jr
    join public.players p on p.id = jr.player_id
    where jr.room_code = p_code
      and p.last_seen_at >= clock_timestamp() - interval '45 seconds'
    order by case when jr.turn_order > v_current_order then 0 else 1 end, jr.turn_order
    limit 1;
  if v_next_judge is null then raise exception 'Nessun giocatore connesso per continuare'; end if;

  update public.rooms set current_round = p_round + 1,
    current_judge_id = v_next_judge, last_activity_at = clock_timestamp()
    where code = p_code;
end $$;

create function public.view_room_tv(p_token uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_judge jsonb;
  v_players jsonb;
begin
  select * into v_room from public.rooms where tv_token = p_token;
  if not found then raise exception 'Schermata TV non valida o stanza eliminata'; end if;

  select jsonb_build_object('nickname', nickname, 'emoji', emoji) into v_judge
    from public.players where id = v_room.current_judge_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'nickname', p.nickname,
    'emoji', p.emoji,
    'score', p.score,
    'online', p.last_seen_at >= clock_timestamp() - interval '45 seconds',
    'is_judge', p.id = v_room.current_judge_id
  ) order by p.joined_at), '[]'::jsonb) into v_players
    from public.players p where p.room_code = v_room.code;

  return jsonb_build_object(
    'code', v_room.code,
    'status', v_room.status,
    'current_round', v_room.current_round,
    'total_rounds', v_room.total_rounds,
    'judge', v_judge,
    'players', v_players
  );
end $$;

revoke execute on function public.heartbeat_room(text), public.view_room_tv(uuid)
  from public, anon, authenticated;
grant execute on function public.heartbeat_room(text) to authenticated;
grant execute on function public.view_room_tv(uuid) to anon, authenticated;
