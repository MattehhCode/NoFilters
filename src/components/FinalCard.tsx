"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { rpc } from "@/lib/supabase";
import type { Player, Room } from "@/types/game";

interface FinalResults {
  winner_player_ids: string[];
  tiebreak_used: boolean;
  question: string | null;
  outcome: string;
  highlight: { question: string; answer: string } | null;
}

function wrappedLines(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).flatMap((word) => {
    if (context.measureText(word).width <= maxWidth) return [word];
    const chunks: string[] = [];
    let chunk = "";
    for (const character of word) {
      if (chunk && context.measureText(chunk + character).width > maxWidth) {
        chunks.push(chunk);
        chunk = "";
      }
      chunk += character;
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  });
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;

  const visible = lines.slice(0, maxLines);
  let last = visible[maxLines - 1];
  while (last && context.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  visible[maxLines - 1] = `${last}…`;
  return visible;
}

function drawLines(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxLines: number,
  lineHeight: number,
) {
  wrappedLines(context, text, maxWidth, maxLines).forEach((line, index) => {
    context.fillText(line, x, y + index * lineHeight);
  });
}

async function createShareImage(
  highlight: FinalResults["highlight"],
  winnerNames: string,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Impossibile creare l'immagine del risultato.");

  const background = context.createLinearGradient(0, 0, 1200, 630);
  background.addColorStop(0, "#0b0b12");
  background.addColorStop(0.65, "#171321");
  background.addColorStop(1, "#26101c");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ff477e";
  context.fillRect(64, 136, 8, 390);

  context.textBaseline = "top";
  context.font = "900 italic 52px system-ui, sans-serif";
  context.fillStyle = "#f7f7fb";
  context.fillText("N🚫", 64, 48);
  context.fillStyle = "#ff477e";
  context.fillText("FILTERS", 205, 48);

  context.font = "800 19px system-ui, sans-serif";
  context.fillStyle = "#ff477e";
  context.fillText("DOMANDA", 100, 145);
  context.font = "700 31px system-ui, sans-serif";
  context.fillStyle = "#f7f7fb";
  drawLines(context, highlight?.question ?? "Nessuna domanda disponibile", 100, 178, 1010, 3, 38);

  context.font = "800 19px system-ui, sans-serif";
  context.fillStyle = "#ff477e";
  context.fillText("ULTIMA RISPOSTA VINCENTE", 100, 326);
  context.font = "700 35px system-ui, sans-serif";
  context.fillStyle = "#f7f7fb";
  drawLines(context, highlight?.answer ?? "Nessuna risposta vincente selezionata", 100, 360, 1010, 3, 42);

  context.font = "600 20px system-ui, sans-serif";
  context.fillStyle = "#c5c2cf";
  drawLines(context, winnerNames, 100, 506, 1010, 1, 26);
  context.font = "500 18px system-ui, sans-serif";
  context.fillStyle = "#c5c2cf";
  context.fillText(window.location.origin, 100, 574);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Il browser non è riuscito a esportare l'immagine."));
    }, "image/png");
  });
}

export function FinalCard({ room, players, me }: {
  room: Room;
  players: Player[];
  me: Player;
}) {
  const router = useRouter();
  const [results, setResults] = useState<FinalResults | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState("");
  const [shareStatus, setShareStatus] = useState("");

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
  const winnerNames = winners.map((player) => `${player.emoji} ${player.nickname}`).join(" · ")
    || "Partita conclusa";
  const isHost = room.host_id === me.id;

  async function createRoom(rematch: boolean) {
    setCreating(true);
    setCreateError("");
    try {
      const newCode = rematch
        ? await rpc<string>("create_rematch_room", { p_code: room.code })
        : await rpc<string>("create_room", { p_nickname: me.nickname, p_emoji: me.emoji });
      router.push(`/room/${newCode}`);
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setCreating(false);
    }
  }

  async function shareResult() {
    setSharing(true);
    setShareError("");
    setShareStatus("");
    try {
      const blob = await createShareImage(results?.highlight ?? null, winnerNames);
      const file = new File([blob], "no-filters-risultato.png", { type: "image/png" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Il risultato di No Filters",
          text: `${winnerNames} · Gioca anche tu`,
          url: window.location.origin,
        });
        setShareStatus("Card condivisa.");
      } else {
        const downloadUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = "no-filters-risultato.png";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1_000);
        setShareStatus("Card scaricata. Puoi inviarla in chat.");
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setShareError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSharing(false);
    }
  }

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
            {winnerNames}
            {winners.length > 1 ? " sono co-vincitori" : ""}
          </p>
          {results.tiebreak_used && results.question && (
            <p className="text-sm text-nf-gray">Spareggio: {results.question}</p>
          )}
          {results.highlight && (
            <section className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-4 text-left">
              <h2 className="text-sm font-bold uppercase tracking-wider text-nf-red">Ultima risposta vincente</h2>
              <p className="text-xs font-semibold uppercase tracking-wider text-nf-gray">Domanda</p>
              <p>{results.highlight.question}</p>
              <p className="text-xs font-semibold uppercase tracking-wider text-nf-gray">Risposta</p>
              <p className="font-semibold">{results.highlight.answer}</p>
            </section>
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
          <button type="button" className="btn-secondary" disabled={sharing} onClick={() => void shareResult()}>
            {sharing ? "Preparo la card…" : "Condividi card"}
          </button>
          {shareStatus && <p role="status" className="text-sm text-green-300">{shareStatus}</p>}
          {shareError && <p role="alert" className="text-sm text-nf-red">{shareError}</p>}
        </>
      ) : (
        <p role="status">Caricamento dei risultati finali…</p>
      )}
      {error && <p role="alert" className="text-nf-red">{error}</p>}
      <div className="space-y-2">
        {isHost && (
          <>
            <button type="button" className="btn" disabled={creating} onClick={() => void createRoom(true)}>
              {creating ? "Creo la rivincita…" : "Rivincita"}
            </button>
            <p className="text-xs text-nf-gray">
              Si apre una nuova lobby: gli altri rientrano usando il nuovo invito.
            </p>
          </>
        )}
        <button type="button" className="btn-secondary" disabled={creating} onClick={() => void createRoom(false)}>
          {creating ? "Creo la stanza…" : "Crea la tua stanza"}
        </button>
        {createError && <p role="alert" className="text-sm text-nf-red">{createError}</p>}
      </div>
    </section>
  );
}
