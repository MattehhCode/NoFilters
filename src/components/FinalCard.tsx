"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { rpc } from "@/lib/supabase";
import type { Player, Room } from "@/types/game";

interface FinalResults {
  winner_player_ids: string[];
  tiebreak_used: boolean;
  question: string | null;
  outcome: string;
}

export function FinalCard({ room, players }: { room: Room; players: Player[] }) {
  const [results, setResults] = useState<FinalResults | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void rpc<FinalResults>("get_final_results", { p_code: room.code })
      .then((value) => {
        if (active) {
          setResults(value);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      active = false;
    };
  }, [room.code]);

  const orderedPlayers = [...players].sort((a, b) => {
    const aWinner = results?.winner_player_ids.includes(a.id) ?? false;
    const bWinner = results?.winner_player_ids.includes(b.id) ?? false;
    return Number(bWinner) - Number(aWinner) || b.score - a.score ||
      Date.parse(a.joined_at) - Date.parse(b.joined_at);
  });
  const winners = orderedPlayers.filter((player) => results?.winner_player_ids.includes(player.id));

  return (
    <section className="card w-full space-y-5 text-center">
      <p className="text-sm font-bold uppercase tracking-widest text-nf-gold">
        Card finale · Classifica conclusiva
      </p>
      {results ? (
        <>
          <h1 className="text-3xl font-black text-nf-gold">
            {winners.length > 1 ? "Pari merito!" : "Vittoria!"}
          </h1>
          <p className="text-2xl font-bold">
            {winners.map((player) => `${player.emoji} ${player.nickname}`).join(" · ")}
            {winners.length > 1 ? " sono co-vincitori" : ""}
          </p>
          {results.tiebreak_used && results.question && (
            <p className="text-sm text-nf-gray">
              Spareggio: {results.question}
            </p>
          )}
          {[
            "shared_no_jury",
            "shared_no_card",
            "shared_no_answers",
            "shared_no_votes",
            "shared_vote_tie",
          ].includes(results.outcome) && (
            <p className="text-sm text-nf-gray">
              {results.outcome === "shared_no_jury" &&
                "Tutti erano in spareggio: il primo posto resta condiviso."}
              {results.outcome === "shared_no_card" &&
                "Il mazzo non aveva altre carte: il primo posto resta condiviso."}
              {results.outcome === "shared_no_answers" &&
                "Nessun finalista ha risposto: il primo posto resta condiviso."}
              {results.outcome === "shared_no_votes" &&
                "La giuria non ha votato: il primo posto resta condiviso."}
              {results.outcome === "shared_vote_tie" &&
                "La giuria ha votato in parità: i finalisti restano co-vincitori."}
            </p>
          )}
          <ol className="space-y-2 text-left" aria-label="Classifica finale">
            {orderedPlayers.map((player, index) => (
              <li
                key={player.id}
                className={`flex items-center justify-between rounded-xl border bg-white/5 p-3 ${
                  results.winner_player_ids.includes(player.id)
                    ? "border-nf-gold text-nf-gold"
                    : "border-white/10"
                }`}
              >
                <span>{index < 3 ? ["🥇", "🥈", "🥉"][index] : `${index + 1}.`} {player.emoji} {player.nickname}</span>
                <b>{player.score} punti</b>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p role="status">Caricamento dei risultati finali…</p>
      )}
      {error && <p role="alert" className="text-nf-red">{error}</p>}
      <Link href="/" className="btn block text-center">Nuova partita</Link>
    </section>
  );
}
