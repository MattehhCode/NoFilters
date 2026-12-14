"use client";

import { useEffect, useState } from "react";
import { getYouTubeVideoId } from "@/lib/youtube";
import { YouTubePlayer } from "@/components/YouTubePlayer";

export function RoomYouTube({
  videoId,
  isHost,
  onSave,
}: {
  videoId: string | null;
  isHost: boolean;
  onSave: (videoId: string | null) => Promise<void>;
}) {
  const [url, setUrl] = useState(videoId ? `https://www.youtube.com/watch?v=${videoId}` : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmedUrl = url.trim();
  const nextVideoId = trimmedUrl ? getYouTubeVideoId(trimmedUrl) : null;
  const unchanged = trimmedUrl ? nextVideoId === videoId : videoId === null;

  useEffect(() => {
    setUrl(videoId ? `https://www.youtube.com/watch?v=${videoId}` : "");
  }, [videoId]);

  if (!isHost && !videoId) return null;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (trimmedUrl && !nextVideoId) {
      setError("Inserisci un link YouTube valido o l'ID del video.");
      return;
    }
    if (nextVideoId === videoId) return;

    setSaving(true);
    try {
      await onSave(nextVideoId);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-4">
      {videoId && <YouTubePlayer videoId={videoId} />}
      {isHost ? (
        <section className="card w-full">
          <form className="flex flex-col gap-3" onSubmit={submit}>
            <label htmlFor="youtube-video" className="text-lg font-bold">
              Video YouTube della stanza
            </label>
            <p className="text-sm text-nf-gray">
              Incolla il link di un video, Short o live. Puoi anche lasciare il campo vuoto per
              rimuoverlo. Il video scelto viene mostrato a tutti i giocatori e sulla TV.
            </p>
            <input
              id="youtube-video"
              className="field"
              type="text"
              inputMode="url"
              maxLength={500}
              placeholder="https://youtu.be/..."
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
            <button
              className="btn"
              disabled={saving || (!!trimmedUrl && !nextVideoId) || unchanged}
            >
              {saving ? "Salvataggio…" : trimmedUrl ? "Imposta video" : "Rimuovi video"}
            </button>
            {error && <p role="alert" className="text-nf-red">{error}</p>}
          </form>
        </section>
      ) : (
        <p className="text-center text-sm text-nf-gray">Solo l&apos;host può cambiare il video.</p>
      )}
    </div>
  );
}
