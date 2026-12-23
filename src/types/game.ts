import { GAME_CONFIG } from "@/lib/gameConfig";

export type RoomStatus =
  | "lobby"
  | "judge_writing"
  | "players_answering"
  | "judge_review"
  | "reveal"
  | "final_tiebreak_answering"
  | "final_tiebreak_voting"
  | "ended";

export interface Room {
  code: string;
  tv_token: string;
  last_activity_at: string;
  host_id: string | null;
  status: RoomStatus;
  current_round: number;
  total_rounds: number;
  current_judge_id: string | null;
  background_media_url: string | null;
  enabled_question_pack_ids: string[];
}

export interface Player {
  id: string;
  room_code: string;
  user_id: string;
  nickname: string;
  emoji: string;
  score: number;
  joined_at: string;
  last_seen_at: string;
}

export function isPlayerOnline(player: Player, now = Date.now()): boolean {
  return now - Date.parse(player.last_seen_at) < GAME_CONFIG.judgeOfflineSeconds * 1_000;
}

export const EMOJIS = ["🧃", "👨🏿", "💅", "🤡", "💀", "😭", "🥀", "🐵", "🗿", "🦁"];
export const MIN_PLAYERS = 3; // deve coincidere con start_game() nel database
export const MAX_PLAYERS = 8; // deve coincidere con join_room() nel database
