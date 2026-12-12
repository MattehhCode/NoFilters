export type RoomStatus = "lobby" | "judge_writing" | "ended";

export interface Room {
  code: string;
  host_id: string | null;
  status: RoomStatus;
  current_round: number;
  total_rounds: number;
  current_judge_id: string | null;
}

export interface Player {
  id: string;
  room_code: string;
  user_id: string;
  nickname: string;
  emoji: string;
  score: number;
}

export const EMOJIS = ["🧃", "👨🏿", "💅", "🤡", "💀", "😭", "🥀", "🐵", "🗿", "🦁"];
export const MIN_PLAYERS = 3; // deve coincidere con start_game() nel database
export const MAX_PLAYERS = 8; // deve coincidere con join_room() nel database
