"use client";

import { useEffect, useState } from "react";
import { parseBackgroundMedia } from "@/lib/audio";
import { BackgroundMedia } from "@/components/BackgroundMedia";

export function RoomMedia({
  mediaUrl,
  isHost,
  onSave,
}: {
  mediaUrl: string | null;
  isHost: boolean;
  onSave: (mediaUrl: string | null) => Promise<void>;
}) {
  const [url, setUrl] = useState(mediaUrl ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmedUrl = url.trim();
  const nextMedia = trimmedUrl ? parseBackgroundMedia(trimmedUrl) : null;
  const nextMediaUrl = nextMedia?.url ?? null;
  const unchanged = trimmedUrl ? nextMediaUrl === mediaUrl : mediaUrl === null;

  useEffect(() => {
    setUrl(mediaUrl ?? "");
  }, [mediaUrl]);

  if (!isHost && !mediaUrl) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (trimmedUrl && !nextMedia) {
      setError("Inserisci un link YouTube valido o un link HTTPS diretto a un file audio.");
      return;
    }
    if (nextMediaUrl === mediaUrl) return;

    setSaving(true);
    try {
      await onSave(nextMediaUrl);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-4">
      <BackgroundMedia mediaUrl={mediaUrl} />
      {isHost ? (
        <section className="card w-full">
          <form className="flex flex-col gap-3" onSubmit={submit}>
            <label htmlFor="background-audio" className="text-lg font-bold">
              Musica di sottofondo della stanza
            </label>
            <p className="text-sm text-nf-gray">
              Incolla un link YouTube oppure un link HTTPS diretto a un file audio pubblico.
              YouTube usa il player ufficiale visibile; il link verrà condiviso con i giocatori e
              con la TV. Lascia vuoto il campo per rimuovere la musica.
            </p>
            <input
              id="background-audio"
              className="field"
              type="url"
              inputMode="url"
              maxLength={2_048}
              placeholder="https://youtu.be/… oppure https://esempio.it/musica.mp3"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
            <button className="btn" disabled={saving || (!!trimmedUrl && !nextMedia) || unchanged}>
              {saving ? "Salvataggio…" : trimmedUrl ? "Imposta musica" : "Rimuovi musica"}
            </button>
            {error && <p role="alert" className="text-nf-red">{error}</p>}
          </form>
        </section>
      ) : (
        <p className="text-center text-sm text-nf-gray">Solo l&apos;host può cambiare la musica.</p>
      )}
    </div>
  );
}
