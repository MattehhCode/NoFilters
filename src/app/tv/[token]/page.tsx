"use client";
import { use, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { RoomStatus } from "@/types/game";

interface TVRoom {
  code: string;
  status: RoomStatus;
  current_round: number;
  total_rounds: number;
  judge: { nickname: string; emoji: string } | null;
  players: Array<{
    nickname: string;
    emoji: string;
    score: number;
    online: boolean;
    is_judge: boolean;
  }>;
}

export default function TVPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [room, setRoom] = useState<TVRoom | null>(null);
  const [error, setError] = useState("");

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
    const timer = window.setInterval(refresh, 5_000);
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
          <p className="text-2xl font-bold tracking-widest text-nf-gray">STANZA {room.code}</p>
          {error && <p role="alert" className="text-nf-red">{error}</p>}
          {room.status === "ended" ? (
            <h1 className="text-7xl font-black text-nf-gold">PARTITA FINITA 🏁</h1>
          ) : room.status === "lobby" ? (
            <h1 className="text-6xl font-black">In attesa dei giocatori…</h1>
          ) : (
            <>
              <p className="text-3xl text-nf-gray">ROUND {room.current_round} / {room.total_rounds}</p>
              <h1 className="text-7xl font-black">È IL TURNO DI</h1>
              <p className="text-6xl font-black text-nf-red">{room.judge?.emoji} {room.judge?.nickname}</p>
            </>
          )}
          <ul className="grid w-full grid-cols-2 gap-4 md:grid-cols-4">
            {room.players.map((player) => (
              <li key={player.nickname} className={`rounded-2xl border p-5 text-2xl ${
                player.is_judge ? "border-nf-gold" : "border-nf-red/40"
              }`}>
                <p>{player.emoji} {player.nickname}</p>
                <p className={`text-sm ${player.online ? "text-green-400" : "text-nf-gray"}`}>
                  {player.online ? "ONLINE" : "OFFLINE"}
                </p>
                {room.status === "ended" && <p className="mt-2 text-nf-gold">{player.score} punti</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
