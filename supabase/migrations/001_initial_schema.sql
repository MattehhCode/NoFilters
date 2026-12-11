-- No Filters - settimana 1-2: stanze, giocatori, rotazione giudici.
-- Le scritture passano SOLO dalle funzioni qui sotto; il client può solo leggere la propria stanza.

create table public.rooms (
  code             text primary key,
  host_id          uuid,
  status           text not null default 'lobby' check (status in ('lobby','judge_writing','ended')),
  current_round    int  not null default 0,
  total_rounds     int  not null default 10 check (total_rounds between 1 and 30),
  current_judge_id uuid,
  created_at       timestamptz not null default now()
);

create table public.players (
  id        uuid primary key default gen_random_uuid(),
  room_code text not null references public.rooms(code) on delete cascade,
  user_id   uuid not null,
  nickname  text not null check (char_length(nickname) between 1 and 16),
  emoji     text not null default '🎭' check (char_length(emoji) <= 8),
  score     int  not null default 0,
  joined_at timestamptz not null default clock_timestamp(),
  unique (room_code, user_id)
);
create unique index players_nickname_unique on public.players (room_code, lower(nickname));

alter table public.rooms
  add foreign key (host_id) references public.players(id) on delete set null,
  add foreign key (current_judge_id) references public.players(id) on delete set null;

create table public.judge_rotation (
  room_code  text not null references public.rooms(code) on delete cascade,
  player_id  uuid not null references public.players(id) on delete cascade,
  turn_order int  not null,
  primary key (room_code, player_id),
  unique (room_code, turn_order)
);

-- security definer: evita la ricorsione della policy su players
create function public.is_member(p_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.players where room_code = p_code and user_id = auth.uid());
$$;

alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.judge_rotation enable row level security;
create policy "membri leggono la stanza"    on public.rooms          for select to authenticated using (public.is_member(code));
create policy "membri leggono i giocatori"  on public.players        for select to authenticated using (public.is_member(room_code));
create policy "membri leggono la rotazione" on public.judge_rotation for select to authenticated using (public.is_member(room_code));

revoke all on public.rooms, public.players, public.judge_rotation from anon, authenticated;
grant select on public.rooms, public.players, public.judge_rotation to authenticated;

create function public.create_room(p_nickname text, p_emoji text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text;
  v_player uuid;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  loop
    select string_agg(substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1), '')
      into v_code from generate_series(1, 4);
    insert into public.rooms (code) values (v_code) on conflict do nothing;
    exit when found;
  end loop;
  insert into public.players (room_code, user_id, nickname, emoji)
    values (v_code, auth.uid(), trim(p_nickname), p_emoji) returning id into v_player;
  update public.rooms set host_id = v_player where code = v_code;
  return v_code;
end $$;

create function public.join_room(p_code text, p_nickname text, p_emoji text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(p_code));
  v_room public.rooms;
begin
  if auth.uid() is null then raise exception 'Non autenticato'; end if;
  -- il lock sulla stanza impedisce di superare il limite con ingressi simultanei
  select * into v_room from public.rooms where code = v_code for update;
  if not found then raise exception 'Stanza non trovata'; end if;
  if exists (select 1 from public.players where room_code = v_code and user_id = auth.uid()) then
    return v_code;
  end if;
  if v_room.status <> 'lobby' then raise exception 'La partita è già iniziata'; end if;
  if (select count(*) from public.players where room_code = v_code) >= 8 then
    raise exception 'Stanza piena (max 8)';
  end if;
  if exists (select 1 from public.players where room_code = v_code and lower(nickname) = lower(trim(p_nickname))) then
    raise exception 'Nickname già usato in questa stanza';
  end if;
  insert into public.players (room_code, user_id, nickname, emoji)
    values (v_code, auth.uid(), trim(p_nickname), p_emoji);
  return v_code;
end $$;

create function public.leave_room(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player uuid;
begin
  select * into v_room from public.rooms where code = p_code for update;
  if not found then return; end if;
  if v_room.status <> 'lobby' then raise exception 'Puoi uscire solo dalla lobby'; end if;
  delete from public.players where room_code = p_code and user_id = auth.uid() returning id into v_player;
  if v_player is null then return; end if;
  if not exists (select 1 from public.players where room_code = p_code) then
    delete from public.rooms where code = p_code;
  elsif v_room.host_id = v_player then
    update public.rooms set host_id =
      (select id from public.players where room_code = p_code order by joined_at limit 1)
      where code = p_code;
  end if;
end $$;

-- helper interno: blocca la stanza e verifica che il chiamante sia l'host
create function public.lock_as_host(p_code text) returns public.rooms
language plpgsql security definer set search_path = '' as $$
declare v_room public.rooms;
begin
  select * into v_room from public.rooms where code = p_code for update;
  if not found or not exists (
    select 1 from public.players where id = v_room.host_id and user_id = auth.uid()
  ) then raise exception 'Solo l''host può farlo'; end if;
  return v_room;
end $$;

create function public.start_game(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_room public.rooms := public.lock_as_host(p_code);
begin
  if v_room.status <> 'lobby' then raise exception 'La partita è già iniziata'; end if;
  if (select count(*) from public.players where room_code = p_code) < 3 then
    raise exception 'Servono almeno 3 giocatori';
  end if;
  insert into public.judge_rotation (room_code, player_id, turn_order)
    select p_code, id, row_number() over (order by random())
    from public.players where room_code = p_code;
  update public.rooms set status = 'judge_writing', current_round = 1,
    current_judge_id = (select player_id from public.judge_rotation where room_code = p_code and turn_order = 1)
    where code = p_code;
end $$;

-- p_round = round che l'host sta vedendo: un doppio click non salta un turno
create function public.next_round(p_code text, p_round int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := public.lock_as_host(p_code);
  v_count int;
begin
  if v_room.status <> 'judge_writing' or v_room.current_round <> p_round then return; end if;
  if v_room.current_round >= v_room.total_rounds then
    update public.rooms set status = 'ended', current_judge_id = null where code = p_code;
    return;
  end if;
  select count(*) into v_count from public.judge_rotation where room_code = p_code;
  update public.rooms set current_round = p_round + 1,
    current_judge_id = (select player_id from public.judge_rotation
                        where room_code = p_code and turn_order = (p_round % v_count) + 1)
    where code = p_code;
end $$;

revoke execute on function public.is_member(text), public.create_room(text,text), public.join_room(text,text,text),
  public.leave_room(text), public.lock_as_host(text), public.start_game(text), public.next_round(text,int)
  from public, anon, authenticated;
grant execute on function public.is_member(text), public.create_room(text,text), public.join_room(text,text,text),
  public.leave_room(text), public.start_game(text), public.next_round(text,int) to authenticated;

alter publication supabase_realtime add table public.rooms, public.players;
