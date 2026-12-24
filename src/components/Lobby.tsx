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
  const [copyError, setCopyError] = useState("");
  const [copied, setCopied] = useState(false);
  const [inviteStatus, setInviteStatus] = useState("");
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

  async function copyRoomCode() {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
    } catch (error) {
      setCopied(false);
      setCopyError(error instanceof Error ? error.message : "Impossibile copiare il codice.");
    }
  }

  async function invitePlayers() {
    setCopyError("");
    setInviteStatus("");
    if (!url) return;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "Gioca a No Filters",
          text: `Unisciti alla stanza ${room.code}`,
          url,
        });
        setInviteStatus("Invito condiviso.");
      } else {
        await navigator.clipboard.writeText(url);
        setInviteStatus("Link copiato. Invialo al gruppo per farlo entrare.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        setInviteStatus("Condivisione non disponibile: link copiato.");
      } catch (copyFailure) {
        setCopyError(copyFailure instanceof Error ? copyFailure.message : "Impossibile condividere o copiare il link.");
      }
    }
  }

  return (
    <>
      <details className="fixed right-4 top-4 z-40">
        <summary
          aria-label={`Mazzi della partita, ${selectedPacks.length} selezionati`}
          title="Mazzi della partita"
          className="relative grid size-11 cursor-pointer list-none place-items-center rounded-full border border-white/10 bg-[#141520]/95 text-nf-gray shadow-lg transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-nf-red"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="1.8">
            <path strokeLinejoin="round" d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-nf-red text-[10px] font-bold text-white">
            {selectedPacks.length}
          </span>
        </summary>
        <div className="absolute right-0 top-14 max-h-[calc(100svh-5.5rem)] w-[min(90vw,24rem)] space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-[#141520] p-4 text-left shadow-2xl">
          <div>
            <h2 className="font-bold">Mazzi delle domande</h2>
            <p className="mt-1 text-sm text-nf-gray">
              L&apos;host sceglie i mazzi; tutti possono giocarli senza acquistarli.
            </p>
          </div>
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

      <div className="flex w-full flex-col items-center gap-3 pb-24">
        <section className="card flex flex-col items-center gap-2 p-4 text-center sm:gap-3 sm:p-5">
          <h1 className="text-xl font-bold">Invita i giocatori</h1>
          <p className="text-xs text-nf-gray">
            Condividi il codice o il QR. Si parte con {MIN_PLAYERS} giocatori online.
          </p>
          <p className="text-xs font-semibold uppercase tracking-widest text-nf-gray">Codice stanza</p>
          <div className="flex items-center gap-2">
            <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-3xl font-black tracking-[0.3em]">
              {room.code}
            </p>
            <button
              type="button"
              aria-label={copied ? "Codice copiato" : "Copia codice stanza"}
              title={copied ? "Copiato" : "Copia codice"}
              onClick={() => void copyRoomCode()}
              className="grid size-10 shrink-0 place-items-center rounded-lg text-nf-gray transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-nf-red"
            >
              {copied ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m5 12 4 4L19 6" />
                </svg>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="1.8">
                  <rect x="8" y="8" width="12" height="12" rx="2" />
                  <path strokeLinecap="round" d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
                </svg>
              )}
            </button>
          </div>
          {copyError && <p role="alert" className="text-xs text-nf-red">{copyError}</p>}
          {url && <div className="rounded-xl bg-white p-2"><QRCodeSVG value={url} size={160} /></div>}
          <button type="button" className="btn-secondary" disabled={!url} onClick={() => void invitePlayers()}>
            Invita
          </button>
          {inviteStatus && <p role="status" className="text-xs text-green-300">{inviteStatus}</p>}
        </section>

        <section className="card p-4">
          <h2 className="mb-2 text-sm font-bold">
            Giocatori <span className="font-normal text-nf-gray">({onlineCount} online · {players.length}/{MAX_PLAYERS})</span>
          </h2>
          <ul className="space-y-2">
            {players.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2 text-sm">
                <span className="font-medium">
                  {p.emoji} {p.nickname}{p.id === room.host_id && <span className="ml-1 text-xs text-nf-gray">host</span>}
                </span>
                <span className={`flex items-center gap-1.5 text-xs ${isPlayerOnline(p) ? "text-green-400" : "text-nf-gray"}`}>
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${isPlayerOnline(p) ? "bg-green-400" : "bg-nf-gray"}`} />
                  {isPlayerOnline(p) ? "online" : "offline"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {isHost ? (
          <div className="w-full space-y-1">
            <button className="btn" disabled={onlineCount < MIN_PLAYERS} onClick={onStart}>
              Inizia partita
            </button>
            {onlineCount < MIN_PLAYERS && (
              <p className="text-center text-xs text-nf-gray">
                Servono {MIN_PLAYERS - onlineCount} giocatori online in più.
              </p>
            )}
          </div>
        ) : (
          <p role="status" className="text-center text-sm text-nf-gray">In attesa che l&apos;host inizi…</p>
        )}
        <p className="text-center text-xs text-nf-gray">
          Se ti disconnetti, riapri la stanza dallo stesso browser per rientrare.
        </p>
      </div>

      <nav
        aria-label="Azioni stanza"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-center justify-between p-4"
      >
        <a
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#141520]/95 px-3 py-2 text-sm text-nf-white shadow-lg transition hover:bg-white/10"
          href={`/tv/${room.tv_token}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4 stroke-current" strokeWidth="1.8">
            <rect x="3" y="5" width="18" height="13" rx="2" />
            <path strokeLinecap="round" d="M8 22h8m-4-4v4" />
          </svg>
          Apri schermo TV
        </a>
        <button
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#141520]/95 px-3 py-2 text-sm text-nf-white shadow-lg transition hover:bg-white/10"
          onClick={onLeave}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4 stroke-current" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
          </svg>
          Esci dalla stanza
        </button>
      </nav>
    </>
  );
}
