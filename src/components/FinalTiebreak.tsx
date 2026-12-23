"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/supabase";
import type { Player, Room } from "@/types/game";

interface TiebreakAnswer {
  id: string;
  text: string;
  nickname?: string;
  emoji?: string;
  is_winner?: boolean;
}

interface TiebreakState {
  status: "answering" | "voting" | "ended";
  question: string | null;
  is_finalist: boolean;
  my_answer: string | null;
  my_vote_answer_id: string | null;
  answer_count: number;
  eligible_answer_count: number;
  vote_count: number;
  eligible_vote_count: number;
  remaining_seconds: number | null;
  answers: TiebreakAnswer[];
  winner_player_ids: string[];
  outcome: string;
}

export function FinalTiebreak({
  room,
  players,
  onRoomRefresh,
}: {
  room: Room;
  players: Player[];
  onRoomRefresh: () => Promise<void>;
}) {
  const [state, setState] = useState<TiebreakState | null>(null);
  const [answer, setAnswer] = useState("");
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refreshing = useRef(false);

  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const current = await rpc<TiebreakState>("get_final_tiebreak_state", { p_code: room.code });
      setState(current);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      refreshing.current = false;
    }
  }, [room.code]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 1_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    setAnswer("");
    setSelectedAnswer("");
  }, [state?.status]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await onRoomRefresh();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const finalists = players.filter((player) => state?.winner_player_ids.includes(player.id));

  return (
    <section className="card w-full space-y-5 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-nf-gold">
        Card Finale · Spareggio per il primo posto
      </p>
      {state?.question && <h1 className="text-2xl font-black">{state.question}</h1>}
      {!state && <p role="status">Preparazione dello spareggio…</p>}
      {state?.status === "answering" && (
        <>
          <p className="text-nf-gray">
            Solo chi è a pari punti in testa risponde. Gli altri giocatori voteranno in forma anonima.
          </p>
          <p className="text-4xl font-black text-nf-red" aria-live="polite">
            {formatTime(state.remaining_seconds ?? 0)}
          </p>
          <p className="text-sm text-nf-gray">
            Risposte finaliste: {state.answer_count}/{state.eligible_answer_count}
          </p>
          {state.is_finalist ? (
            state.my_answer ? (
              <p role="status">Risposta inviata. Attendi che gli altri finalisti rispondano.</p>
            ) : (
              <form className="flex flex-col gap-3" onSubmit={(event) => {
                event.preventDefault();
                void run(() => rpc("submit_final_tiebreak_answer", {
                  p_code: room.code,
                  p_answer: answer,
                }));
              }}>
                <label htmlFor="final-tiebreak-answer">La tua risposta</label>
                <textarea
                  id="final-tiebreak-answer"
                  className="field min-h-28"
                  maxLength={500}
                  required
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                />
                <button className="btn" disabled={busy || !answer.trim()}>
                  Invia risposta
                </button>
              </form>
            )
          ) : (
            <p>Attendi le risposte dei finalisti: poi potrai votare.</p>
          )}
        </>
      )}
      {state?.status === "voting" && (
        <>
          <p className="text-nf-gray">
            La giuria vota in forma anonima. I finalisti non possono votare.
          </p>
          <p className="text-4xl font-black text-nf-red" aria-live="polite">
            {formatTime(state.remaining_seconds ?? 0)}
          </p>
          {state.is_finalist ? (
            <p>Le risposte sono state inviate. La giuria sta votando…</p>
          ) : state.my_vote_answer_id ? (
            <p role="status">Voto registrato. Attendi il risultato.</p>
          ) : (
            <form className="space-y-3 text-left" onSubmit={(event) => {
              event.preventDefault();
              void run(() => rpc("vote_final_tiebreak", {
                p_code: room.code,
                p_answer_id: selectedAnswer,
              }));
            }}>
              {state.answers.map((item, index) => (
                <label key={item.id} className="card flex cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="final-tiebreak-vote"
                    required
                    value={item.id}
                    checked={selectedAnswer === item.id}
                    onChange={() => setSelectedAnswer(item.id)}
                  />
                  <span><b>Risposta {index + 1}:</b> {item.text}</span>
                </label>
              ))}
              <p className="text-sm text-nf-gray">
                Voti ricevuti: {state.vote_count}/{state.eligible_vote_count}
              </p>
              <button className="btn" disabled={busy || !selectedAnswer}>Conferma voto</button>
            </form>
          )}
        </>
      )}
      {state?.status === "ended" && (
        <>
          <h2 className="text-2xl font-black text-nf-gold">Spareggio concluso</h2>
          <p>
            {finalists.map((player) => `${player.emoji} ${player.nickname}`).join(" · ")}
            {finalists.length > 1 ? " condividono la vittoria." : " vince lo spareggio."}
          </p>
        </>
      )}
      {error && <p role="alert" className="text-nf-red">{error}</p>}
    </section>
  );
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
