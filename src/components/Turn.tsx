"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/supabase";
import type { Player, Room, RoomStatus } from "@/types/game";
import { GAME_CONFIG } from "@/lib/gameConfig";

interface RoundAnswer {
  id: string;
  text: string;
  nickname?: string;
  emoji?: string;
  is_winner?: boolean;
}

interface RoundState {
  status: RoomStatus;
  round: number;
  is_judge: boolean;
  is_host: boolean;
  judge_online: boolean;
  question: string | null;
  answer_deadline_at: string | null;
  remaining_seconds: number | null;
  answer_count: number;
  eligible_count: number;
  my_answer: string | null;
  answers: RoundAnswer[];
  question_category: string | null;
  can_reroll_question: boolean;
  can_extend_time: boolean;
  can_edit_answer: boolean;
}

interface QuestionCard {
  id: string;
  category: string;
  question: string;
}

export function Turn({ room, players, onRoomRefresh }: {
  room: Room; players: Player[]; onRoomRefresh: () => Promise<void>;
}) {
  const [state, setState] = useState<RoundState | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [questionCategory, setQuestionCategory] = useState("");
  const [editingAnswer, setEditingAnswer] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refreshing = useRef(false);

  useEffect(() => {
    setQuestion("");
    setAnswer("");
    setSelectedAnswer("");
    setQuestionCategory("");
    setEditingAnswer(false);
  }, [state?.round, state?.status]);

  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const current = await rpc<RoundState>("get_round_state", { p_code: room.code });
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
    const timer = window.setInterval(() => void refresh(), GAME_CONFIG.roundStatePollMs);
    return () => window.clearInterval(timer);
  }, [refresh]);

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

  async function rollQuestionCard() {
    setBusy(true);
    setError("");
    try {
      const card = await rpc<QuestionCard>("roll_question_card", { p_code: room.code });
      setQuestion(card.question);
      setQuestionCategory(card.category);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const judge = players.find((player) => player.id === room.current_judge_id);
  const remaining = state?.remaining_seconds;
  const winner = state?.answers.find((item) => item.is_winner);
  const winnerScore = players.find((player) => player.nickname === winner?.nickname)?.score;

  return (
    <>
      <p className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-nf-gray">
        Round {state?.round ?? room.current_round} di {room.total_rounds}
      </p>
      <section className="card text-center">
        {!state ? (
          <p role="status" aria-live="polite">Connessione al round…</p>
        ) : (
          <>
            <p className="text-nf-gray">Giudice del round</p>
            <p className="text-3xl font-black">{judge?.emoji} {judge?.nickname ?? "In aggiornamento…"}</p>
          </>
        )}
        {state?.status === "judge_writing" && state.is_judge && (
          <form className="mt-5 flex flex-col gap-3" onSubmit={(event) => {
            event.preventDefault();
            void run(() => rpc("submit_round_question", { p_code: room.code, p_question: question }));
          }}>
            <h2 className="text-xl font-bold">Scrivi la domanda</h2>
            <p className="text-sm text-nf-gray">Gli altri giocatori avranno 90 secondi per inviare una risposta.</p>
            <div className="space-y-2">
              <button type="button" className="btn-secondary"
                disabled={busy || Boolean(state.question_category && !state.can_reroll_question)}
                onClick={() => void rollQuestionCard()}>
                {state.can_reroll_question
                  ? "🔁 Rilancia il dado (una volta per partita)"
                  : state.question_category
                    ? "🎲 Dado delle domande già usato"
                    : "🎲 Lancia il dado delle domande"}
              </button>
              {(questionCategory || state.question_category) && (
                <p className="text-sm text-nf-gray">
                  Categoria: {questionCategory || state.question_category}. Puoi modificare la domanda o scriverne una tua.
                </p>
              )}
            </div>
            <label htmlFor="round-question">Scrivi la domanda per questo round</label>
            <textarea id="round-question" className="field min-h-28" maxLength={300} required
              value={question} onChange={(event) => setQuestion(event.target.value)} />
            <p className="text-sm text-nf-gray">{question.trim().length}/300</p>
            <button className="btn" disabled={busy || !question.trim()}>Invia domanda</button>
          </form>
        )}
        {state?.status === "judge_writing" && !state.is_judge && (
          <p className="mt-4 text-nf-gray">
            {state.judge_online
              ? "Il giudice sta preparando la domanda…"
              : "Il giudice è disconnesso. Se non rientra entro 45 secondi, l'host subentrerà automaticamente."}
          </p>
        )}
        {state?.status === "players_answering" && (
          <div className="mt-5 space-y-4">
            <h2 className="text-xl font-bold">È il momento di rispondere</h2>
            <p className="text-2xl font-bold">{state.question}</p>
            <p className="text-4xl font-black text-nf-red" aria-live="polite">
              {remaining === null ? "--:--" : formatTime(remaining ?? 0)}
            </p>
            <p className="text-nf-gray">Risposte ricevute: {state.answer_count}/{state.eligible_count}</p>
            {state.is_judge ? (
              <div className="space-y-3">
                <p>Gli altri giocatori stanno rispondendo. Le risposte resteranno anonime fino alla scelta.</p>
                {state.can_extend_time && (
                  <button className="btn-secondary" disabled={busy} onClick={() => void run(
                    () => rpc("extend_answer_time", { p_code: room.code }),
                  )}>⏱️ Aggiungi 15 secondi (una volta per partita)</button>
                )}
                {!state.can_extend_time && (
                  <p className="text-sm text-nf-gray">Il tempo extra è già stato usato in questa partita.</p>
                )}
              </div>
            ) : state.my_answer ? (
              editingAnswer ? (
                <form className="flex flex-col gap-3" onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    await rpc("edit_round_answer", { p_code: room.code, p_answer: answer });
                    setEditingAnswer(false);
                  });
                }}>
                  <p className="text-sm text-nf-gray">Puoi modificare questa risposta una sola volta prima della scadenza.</p>
                  <label htmlFor="round-answer-edit">Modifica la tua risposta</label>
                  <textarea id="round-answer-edit" className="field min-h-28" maxLength={500} required
                    value={answer} onChange={(event) => setAnswer(event.target.value)} />
                  <button className="btn" disabled={busy || !answer.trim()}>Conferma seconda chance</button>
                  <button type="button" className="text-nf-gray underline"
                    onClick={() => setEditingAnswer(false)}>Annulla</button>
                </form>
              ) : (
                <div className="space-y-3">
                  <p role="status">Risposta inviata. Attendi gli altri giocatori o la fine del tempo.</p>
                  {state.can_edit_answer && (
                    <button className="btn-secondary" disabled={busy} onClick={() => {
                      setAnswer(state.my_answer ?? "");
                      setEditingAnswer(true);
                    }}>✍️ Usa la seconda chance</button>
                  )}
                  {!state.can_edit_answer && (
                    <p className="text-sm text-nf-gray">La seconda chance è già stata usata o non è più disponibile.</p>
                  )}
                </div>
              )
            ) : (
              <form className="flex flex-col gap-3" onSubmit={(event) => {
                event.preventDefault();
                void run(() => rpc("submit_round_answer", { p_code: room.code, p_answer: answer }));
              }}>
                <p className="text-sm text-nf-gray">Invia una sola risposta prima che il timer arrivi a zero. Non potrai modificarla.</p>
                <label htmlFor="round-answer">La tua risposta</label>
                <textarea id="round-answer" className="field min-h-28" maxLength={500} required
                  value={answer} onChange={(event) => setAnswer(event.target.value)} />
                <button className="btn" disabled={busy || !answer.trim()}>Invia risposta</button>
              </form>
            )}
          </div>
        )}
        {state?.status === "judge_review" && (
          <div className="mt-5 space-y-4">
            <h2 className="text-xl font-bold">Il giudice sceglie la risposta migliore</h2>
            <p className="text-xl font-bold">{state.question}</p>
            <p className="text-nf-gray">Il giudice valuta {state.answer_count} risposte anonime.</p>
            {state.is_judge ? (
              state.answers.length === 0 ? (
                <div className="space-y-3">
                  <p>Nessuna risposta ricevuta: il round si chiude senza assegnare punti.</p>
                  <button className="btn" disabled={busy} onClick={() => void run(
                    () => rpc("skip_round_winner", { p_code: room.code }),
                  )}>Mostra reveal senza vincitore</button>
                </div>
              ) : (
                <form className="space-y-3 text-left" onSubmit={(event) => {
                  event.preventDefault();
                  void run(() => rpc("choose_round_winner", {
                    p_code: room.code, p_answer_id: selectedAnswer,
                  }));
                }}>
                  {state.answers.map((item, index) => (
                    <label key={item.id} className="card flex cursor-pointer items-start gap-3">
                      <input type="radio" name="winner" required value={item.id}
                        checked={selectedAnswer === item.id}
                        onChange={() => setSelectedAnswer(item.id)} />
                      <span><b>Risposta {index + 1}:</b> {item.text}</span>
                    </label>
                  ))}
                  <button className="btn" disabled={busy || !selectedAnswer}>Scegli la vincitrice</button>
                </form>
              )
            ) : (
              <p>
                {state.judge_online
                  ? "Il giudice sta scegliendo la risposta migliore…"
                  : "Il giudice è disconnesso. Se non rientra entro 45 secondi, l'host subentrerà automaticamente."}
              </p>
            )}
          </div>
        )}
        {state?.status === "reveal" && (
          <div className="mt-5 space-y-4">
            <h2 className="text-xl font-bold">Reveal del round</h2>
            <p className="text-2xl font-bold">{state.question}</p>
            {state.answers.length === 0 ? (
              <p>Nessuna risposta ricevuta: nessun punto assegnato.</p>
            ) : (
              <>
                <p>
                  Il giudice ha scelto la risposta vincente! 🏆
                  {winner?.nickname && ` ${winner.emoji} ${winner.nickname} ora ha ${winnerScore ?? 0} punti.`}
                </p>
                <ul className="space-y-3 text-left">
                  {state.answers.map((item) => (
                    <li key={item.id} className={`card ${item.is_winner ? "border-nf-gold" : ""}`}>
                      <p>{item.is_winner && "🏆 "}{item.text}</p>
                      <p className="mt-2 text-sm text-nf-gray">{item.emoji} {item.nickname}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
      <a className="btn-secondary text-center" href={`/tv/${room.tv_token}`} target="_blank" rel="noopener noreferrer">
        📺 Apri schermo TV
      </a>
      {state?.status === "reveal" && state.is_host && (
        <>
          <p className="text-center text-sm text-nf-gray">
            {state.round >= room.total_rounds
              ? "La partita è conclusa: mostra la classifica finale."
              : "Quando tutti hanno visto il risultato, l'host può avviare il round successivo."}
          </p>
          <button className="btn" disabled={busy} onClick={() => void run(
            () => rpc("next_round", { p_code: room.code, p_round: state.round }),
          )}>
            {state.round >= room.total_rounds ? "Termina partita" : "Prossimo round ➡️"}
          </button>
        </>
      )}
      {error && <p role="alert" className="text-nf-red">{error}</p>}
    </>
  );
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
