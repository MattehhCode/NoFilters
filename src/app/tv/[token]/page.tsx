"use client";
import { use, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { RoomStatus } from "@/types/game";
import { GAME_CONFIG } from "@/lib/gameConfig";
import { BackgroundMedia } from "@/components/BackgroundMedia";

interface TVRoom {
  code: string;
  status: RoomStatus;
  current_round: number;
  total_rounds: number;
  background_media_url: string | null;
  question: string | null;
  remaining_seconds: number | null;
  answer_count: number;
  eligible_count: number;
  judge: { nickname: string; emoji: string } | null;
  answers: Array<{
    text: string;
    nickname: string;
    emoji: string;
    is_winner: boolean;
  }>;
  players: Array<{
    nickname: string;
    emoji: string;
    score: number;
    online: boolean;
    is_judge: boolean;
    is_final_winner: boolean;
  }>;
  final_winner_ids: string[];
  final_tiebreak: {
    status: "answering" | "voting" | "ended";
    question: string | null;
    answer_count: number;
    eligible_answer_count: number;
    vote_count: number;
    eligible_vote_count: number;
    remaining_seconds: number | null;
    outcome: string;
    answers: Array<{
      id: string;
      text: string;
      nickname?: string;
      emoji?: string;
      is_winner?: boolean;
    }>;
  } | null;
}

export default function TVPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [room, setRoom] = useState<TVRoom | null>(null);
  const [error, setError] = useState("");
  const orderedPlayers = room
    ? [...room.players].sort((a, b) =>
      Number(b.is_final_winner) - Number(a.is_final_winner) ||
      b.score - a.score ||
      a.nickname.localeCompare(b.nickname))
    : [];

  useEffect(() => {
    let active = true;
    let fetching = false;
    const refresh = async () => {
      if (fetching) return;
      fetching = true;
      try {
        const { data, error: rpcError } = await supabase().rpc("view_room_tv", { p_token: token });
        if (rpcError) throw new Error(rpcError.message);
        if (active) {
          setRoom(data as TVRoom);
          setError("");
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        fetching = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, GAME_CONFIG.tvPollMs);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [token]);

  return (
    <section className="fixed inset-0 z-50 flex min-h-screen flex-col items-center justify-center overflow-auto bg-nf-black p-8 text-center">
      {error && !room && <p role="alert" className="text-2xl text-nf-red">{error}</p>}
      {!room && !error && <p className="text-3xl">Connessione alla partita…</p>}
      {room && (
        <div className="flex w-full max-w-6xl flex-col items-center gap-8">
          <p className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold tracking-widest text-nf-gray">
            STANZA {room.code}
          </p>
          <BackgroundMedia mediaUrl={room.background_media_url} />
          {error && <p role="alert" className="text-nf-red">{error}</p>}
          {room.status === "ended" ? (
            <>
              <h1 className="text-7xl font-black text-nf-gold">PARTITA FINITA 🏁</h1>
              <p className="text-3xl font-bold text-nf-gold">
                {room.players.filter((player) => player.is_final_winner)
                  .map((player) => `${player.emoji} ${player.nickname}`).join(" · ")}
                {room.players.filter((player) => player.is_final_winner).length > 1
                  ? " — pari merito"
                  : ""}
              </p>
            </>
          ) : room.status === "lobby" ? (
            <h1 className="text-6xl font-black">In attesa dei giocatori…</h1>
          ) : (
            <>
              <p className="text-3xl text-nf-gray">ROUND {room.current_round} / {room.total_rounds}</p>
              {room.status !== "final_tiebreak_answering" &&
                room.status !== "final_tiebreak_voting" && (
                <p className="text-5xl font-black text-nf-red">
                  {room.judge?.emoji} {room.judge?.nickname}
                </p>
              )}
              {room.status === "judge_writing" && <h1 className="text-5xl font-black">STA SCRIVENDO LA DOMANDA…</h1>}
              {room.status === "players_answering" && (
                <>
                  <p className="max-w-5xl text-5xl font-bold">{room.question}</p>
                  <p className="text-7xl font-black text-nf-gold">
                    {formatTime(room.remaining_seconds ?? 0)}
                  </p>
                  <p className="text-2xl">Risposte {room.answer_count}/{room.eligible_count}</p>
                </>
              )}
              {room.status === "judge_review" && (
                <>
                  <p className="max-w-5xl text-4xl font-bold">{room.question}</p>
                  <h1 className="text-5xl font-black">IL GIUDICE STA VALUTANDO…</h1>
                  <p className="text-2xl">Risposte ricevute: {room.answer_count}</p>
                </>
              )}
              {room.status === "reveal" && (
                <>
                  <p className="max-w-5xl text-4xl font-bold">{room.question}</p>
                  {room.answers.length === 0 ? (
                    <p className="text-3xl text-nf-gray">Nessuna risposta: nessun punto assegnato.</p>
                  ) : (
                    <ul className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
                      {room.answers.map((answer, index) => (
                        <li key={`${answer.nickname}-${index}`} className={`rounded-2xl border bg-white/5 p-5 text-2xl ${
                          answer.is_winner ? "border-nf-gold text-nf-gold" : "border-white/10"
                        }`}>
                          <p>{answer.is_winner && "🏆 "}{answer.text}</p>
                          <p className="mt-2 text-base">{answer.emoji} {answer.nickname}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              {(room.status === "final_tiebreak_answering" ||
                room.status === "final_tiebreak_voting") && room.final_tiebreak && (
                <>
                  <h1 className="text-5xl font-black text-nf-gold">SPAREGGIO PER IL PRIMO POSTO</h1>
                  <p className="max-w-5xl text-4xl font-bold">{room.final_tiebreak.question}</p>
                  <p className="text-3xl text-nf-gray">
                    {room.status === "final_tiebreak_answering"
                      ? `Risposte finaliste: ${room.final_tiebreak.answer_count}/${room.final_tiebreak.eligible_answer_count}`
                      : `Voti della giuria: ${room.final_tiebreak.vote_count}/${room.final_tiebreak.eligible_vote_count}`}
                  </p>
                  {room.status === "final_tiebreak_voting" && (
                    <ul className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
                      {room.final_tiebreak.answers.map((answer) => (
                        <li key={answer.id} className="rounded-2xl border border-white/10 bg-white/5 p-5 text-2xl">
                          {answer.text}
                        </li>
                      ))}
                    </ul>
                  )}
                  {room.status === "final_tiebreak_answering" && (
                    <p className="text-6xl font-black text-nf-gold">
                      {formatTime(room.final_tiebreak.remaining_seconds ?? 0)}
                    </p>
                  )}
                </>
              )}
            </>
          )}
          <ul className="grid w-full grid-cols-2 gap-4 md:grid-cols-4">
            {orderedPlayers.map((player, index) => (
              <li key={player.nickname} className={`rounded-2xl border bg-white/5 p-5 text-2xl ${
                player.is_final_winner || player.is_judge ? "border-nf-gold" : "border-white/10"
              }`}>
                <p>{player.emoji} {player.nickname}</p>
                <p className="text-sm text-nf-gray">{index < 3 ? ["🥇", "🥈", "🥉"][index] : `${index + 1}.`}</p>
                <p className={`text-sm ${player.online ? "text-green-400" : "text-nf-gray"}`}>
                  {player.online ? "ONLINE" : "OFFLINE"}
                </p>
                <p className="mt-2 text-nf-gold">{player.score} punti</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
