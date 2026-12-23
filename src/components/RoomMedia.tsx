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
    <details className="fixed left-4 top-4 z-40">
      <summary
        aria-label={isHost ? "Musica e impostazioni audio" : "Apri musica di sottofondo"}
        title="Musica di sottofondo"
        className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-white/10 bg-[#141520]/95 text-nf-gray shadow-lg transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-nf-red"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      </summary>
      <div className="absolute left-0 top-14 max-h-[calc(100svh-5.5rem)] w-[min(90vw,24rem)] space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-[#141520] p-4 text-left shadow-2xl">
        <BackgroundMedia mediaUrl={mediaUrl} />
        {isHost ? (
          <form className="flex flex-col gap-3" onSubmit={submit}>
            <label htmlFor="background-audio" className="font-bold">
              Musica di sottofondo
            </label>
            <p className="text-sm text-nf-gray">
              Incolla un link YouTube o un link HTTPS diretto a un file audio. Il player è condiviso
              con la stanza e la TV.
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
        ) : null}
      </div>
    </details>
  );
}
