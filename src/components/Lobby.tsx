"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { MAX_PLAYERS, MIN_PLAYERS, type Player, type Room } from "@/types/game";

export function Lobby({ room, players, me, onStart, onLeave }: {
  room: Room; players: Player[]; me: Player; onStart: () => void; onLeave: () => void;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/room/${room.code}`), [room.code]);
  const isHost = room.host_id === me.id;

  return (
    <>
      <section className="card flex flex-col items-center gap-3">
        <p className="text-nf-gray">CODICE STANZA</p>
        <p className="text-5xl font-black tracking-[0.3em]">{room.code}</p>
        {url && <div className="rounded-xl bg-white p-3"><QRCodeSVG value={url} size={180} /></div>}
      </section>
      <section className="card">
        <p className="mb-2 text-nf-gray">Giocatori {players.length}/{MAX_PLAYERS}</p>
        <ul className="space-y-1 text-lg">
          {players.map((p) => (
            <li key={p.id}>{p.emoji} {p.nickname}{p.id === room.host_id && " (Host)"}</li>
          ))}
        </ul>
      </section>
      {isHost ? (
        <button className="btn" disabled={players.length < MIN_PLAYERS} onClick={onStart}>
          {players.length < MIN_PLAYERS ? `Servono ${MIN_PLAYERS} giocatori` : "▶️ INIZIA - SENZA FILTRI"}
        </button>
      ) : (
        <p className="text-nf-gray">In attesa che l&apos;host inizi…</p>
      )}
      <button className="text-nf-gray underline" onClick={onLeave}>Esci dalla stanza</button>
    </>
  );
}
