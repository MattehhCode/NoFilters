create index if not exists rooms_last_activity_at_idx
  on public.rooms (last_activity_at);

create index if not exists players_room_last_seen_idx
  on public.players (room_code, last_seen_at);

create index if not exists round_answers_room_round_idx
  on public.round_answers (room_code, round_number);

create index if not exists judge_rotation_room_order_idx
  on public.judge_rotation (room_code, turn_order);

create index if not exists rpc_rate_limits_window_idx
  on public.rpc_rate_limits (window_started_at);
