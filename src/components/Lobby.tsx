"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { isPlayerOnline, MAX_PLAYERS, MIN_PLAYERS, type Player, type Room } from "@/types/game";

export function Lobby({ room, players, me, onStart, onLeave }: {
  room: Room; players: Player[]; me: Player; onStart: () => void; onLeave: () => void;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/room/${room.code}`), [room.code]);
  const isHost = room.host_id === me.id;
  const onlineCount = players.filter((player) => isPlayerOnline(player)).length;

  return (
    <>
      <section className="card flex flex-col items-center gap-3">
        <p className="text-nf-gray">CODICE STANZA</p>
        <p className="text-5xl font-black tracking-[0.3em]">{room.code}</p>
        {url && <div className="rounded-xl bg-white p-3"><QRCodeSVG value={url} size={180} /></div>}
      </section>
      <section className="card">
        <p className="mb-2 text-nf-gray">Giocatori online {onlineCount} · presenti {players.length}/{MAX_PLAYERS}</p>
        <ul className="space-y-1 text-lg">
          {players.map((p) => (
            <li key={p.id}>
              {p.emoji} {p.nickname}{p.id === room.host_id && " (Host)"}
              <span className={`ml-2 text-sm ${isPlayerOnline(p) ? "text-green-400" : "text-nf-gray"}`}>
                {isPlayerOnline(p) ? "online" : "offline"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <a className="btn text-center" href={`/tv/${room.tv_token}`} target="_blank" rel="noopener noreferrer">
        📺 Apri schermo TV
      </a>
      {isHost ? (
        <button className="btn" disabled={onlineCount < MIN_PLAYERS} onClick={onStart}>
          {onlineCount < MIN_PLAYERS ? `Servono ${MIN_PLAYERS} giocatori online` : "▶️ INIZIA - SENZA FILTRI"}
        </button>
      ) : (
        <p className="text-nf-gray">In attesa che l&apos;host inizi…</p>
      )}
      <button className="text-nf-gray underline" onClick={onLeave}>Esci dalla stanza</button>
    </>
  );
}
