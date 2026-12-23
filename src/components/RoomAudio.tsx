"use client";

import { useEffect, useState } from "react";
import { getDirectAudioUrl } from "@/lib/audio";
import { BackgroundAudio } from "@/components/BackgroundAudio";

export function RoomAudio({
  audioUrl,
  isHost,
  onSave,
}: {
  audioUrl: string | null;
  isHost: boolean;
  onSave: (audioUrl: string | null) => Promise<void>;
}) {
  const [url, setUrl] = useState(audioUrl ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmedUrl = url.trim();
  const nextAudioUrl = trimmedUrl ? getDirectAudioUrl(trimmedUrl) : null;
  const unchanged = trimmedUrl ? nextAudioUrl === audioUrl : audioUrl === null;

  useEffect(() => {
    setUrl(audioUrl ?? "");
  }, [audioUrl]);

  if (!isHost && !audioUrl) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (trimmedUrl && !nextAudioUrl) {
      setError("Inserisci un link HTTPS diretto a un file audio, non una pagina YouTube.");
      return;
    }
    if (nextAudioUrl === audioUrl) return;

    setSaving(true);
    try {
      await onSave(nextAudioUrl);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-4">
      <BackgroundAudio audioUrl={audioUrl} />
      {isHost ? (
        <section className="card w-full">
          <form className="flex flex-col gap-3" onSubmit={submit}>
            <label htmlFor="background-audio" className="text-lg font-bold">
              Audio di sottofondo della stanza
            </label>
            <p className="text-sm text-nf-gray">
              Incolla un link HTTPS diretto a un file audio pubblico e riproducibile dal browser.
              Il link sarà condiviso con i giocatori e con la TV: non usare URL con credenziali
              private o link a pagine YouTube. Lascia vuoto il campo per rimuovere l&apos;audio.
            </p>
            <input
              id="background-audio"
              className="field"
              type="url"
              inputMode="url"
              maxLength={2_048}
              placeholder="https://esempio.it/musica.mp3"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
            <button className="btn" disabled={saving || (!!trimmedUrl && !nextAudioUrl) || unchanged}>
              {saving ? "Salvataggio…" : trimmedUrl ? "Imposta audio" : "Rimuovi audio"}
            </button>
            {error && <p role="alert" className="text-nf-red">{error}</p>}
          </form>
        </section>
      ) : (
        <p className="text-center text-sm text-nf-gray">Solo l&apos;host può cambiare l&apos;audio.</p>
      )}
    </div>
  );
}
