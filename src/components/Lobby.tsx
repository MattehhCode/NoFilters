"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { rpc } from "@/lib/supabase";
import { isPlayerOnline, MAX_PLAYERS, MIN_PLAYERS, type Player, type Room } from "@/types/game";

interface QuestionPack {
  id: string;
  name: string;
  description: string;
  is_free: boolean;
  is_available: boolean;
}

export function Lobby({ room, players, me, onStart, onLeave, onRoomRefresh }: {
  room: Room;
  players: Player[];
  me: Player;
  onStart: () => void;
  onLeave: () => void;
  onRoomRefresh: () => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [packs, setPacks] = useState<QuestionPack[]>([]);
  const [selectedPacks, setSelectedPacks] = useState(room.enabled_question_pack_ids ?? ["base"]);
  const [packsBusy, setPacksBusy] = useState(false);
  const [packError, setPackError] = useState("");
  useEffect(() => setUrl(`${window.location.origin}/room/${room.code}`), [room.code]);
  useEffect(() => {
    let active = true;
    void rpc<QuestionPack[]>("get_question_pack_catalog", {})
      .then((catalog) => { if (active) setPacks(catalog); })
      .catch((error: unknown) => {
        if (active) setPackError(error instanceof Error ? error.message : "Impossibile caricare i mazzi.");
      });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    setSelectedPacks(room.enabled_question_pack_ids ?? ["base"]);
  }, [room.enabled_question_pack_ids]);

  const isHost = room.host_id === me.id;
  const onlineCount = players.filter((player) => isPlayerOnline(player)).length;

  async function togglePack(packId: string, enabled: boolean) {
    const previous = selectedPacks;
    const next = enabled
      ? [...previous, packId]
      : previous.filter((id) => id !== packId);
    setSelectedPacks(next);
    setPacksBusy(true);
    setPackError("");
    try {
      await rpc("set_room_question_packs", { p_code: room.code, p_pack_ids: next });
      await onRoomRefresh();
    } catch (error) {
      setSelectedPacks(previous);
      setPackError(error instanceof Error ? error.message : "Impossibile aggiornare i mazzi.");
    } finally {
      setPacksBusy(false);
    }
  }

  return (
    <>
      <section className="card flex flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-bold">Invita i giocatori</h1>
        <p className="text-center text-sm text-nf-gray">
          Condividi il codice o il QR. Si parte con almeno {MIN_PLAYERS} giocatori online.
        </p>
        <p className="text-xs font-semibold uppercase tracking-widest text-nf-gray">Codice stanza</p>
        <p className="rounded-xl border border-white/10 bg-white/5 px-5 py-2 text-4xl font-black tracking-[0.3em]">
          {room.code}
        </p>
        {url && <div className="rounded-xl bg-white p-3"><QRCodeSVG value={url} size={180} /></div>}
      </section>
      <section className="card">
        <h2 className="mb-3 text-lg font-bold">
          Giocatori <span className="text-sm font-normal text-nf-gray">({onlineCount} online · {players.length}/{MAX_PLAYERS})</span>
        </h2>
        <ul className="space-y-2">
          {players.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2">
              <span className="font-medium">
                {p.emoji} {p.nickname}{p.id === room.host_id && <span className="ml-1 text-xs text-nf-gray">host</span>}
              </span>
              <span className={`text-xs ${isPlayerOnline(p) ? "text-green-400" : "text-nf-gray"}`}>
                {isPlayerOnline(p) ? "online" : "offline"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <details className="card w-full">
        <summary className="cursor-pointer font-bold">
          Mazzi delle domande <span className="font-normal text-nf-gray">· {selectedPacks.length} selezionati</span>
        </summary>
        <div className="mt-4 space-y-3">
          <p className="text-sm text-nf-gray">
            L&apos;host sceglie i mazzi; tutti possono giocarli senza acquistarli.
          </p>
          {packs.length === 0 ? (
            <p role="status" className="text-sm text-nf-gray">Caricamento dei mazzi…</p>
          ) : (
            <fieldset disabled={!isHost || packsBusy} className="space-y-3">
              {packs.map((pack) => (
                <label key={pack.id} className="flex items-start gap-3">
                  <input type="checkbox" className="mt-1"
                    checked={selectedPacks.includes(pack.id)}
                    disabled={!pack.is_available || pack.id === "base"}
                    onChange={(event) => void togglePack(pack.id, event.target.checked)} />
                  <span>
                    <b>{pack.name}</b>{pack.is_free && <span className="text-sm text-nf-gray"> · gratis</span>}
                    <span className="block text-sm text-nf-gray">{pack.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {!isHost && <p className="text-sm text-nf-gray">Solo l&apos;host può scegliere i mazzi.</p>}
          {packError && <p role="alert" className="text-sm text-nf-red">{packError}</p>}
        </div>
      </details>
      <a className="btn-secondary text-center" href={`/tv/${room.tv_token}`} target="_blank" rel="noopener noreferrer">
        📺 Apri schermo TV
      </a>
      {isHost ? (
        <div className="w-full space-y-2">
          <button className="btn" disabled={onlineCount < MIN_PLAYERS} onClick={onStart}>
            Inizia partita
          </button>
          {onlineCount < MIN_PLAYERS && (
            <p className="text-center text-sm text-nf-gray">
              Servono {MIN_PLAYERS - onlineCount} giocatori online in più per iniziare.
            </p>
          )}
        </div>
      ) : (
        <p role="status" className="text-center text-nf-gray">Stanza pronta. In attesa che l&apos;host inizi…</p>
      )}
      <p className="text-center text-sm text-nf-gray">
        Se perdi la connessione, riapri la stanza dallo stesso browser per rientrare.
      </p>
      <button className="text-sm text-nf-gray underline" onClick={onLeave}>Esci dalla stanza</button>
    </>
  );
}
