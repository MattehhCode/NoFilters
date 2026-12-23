"use client";

import { useEffect, useState } from "react";
import { parseBackgroundMedia } from "@/lib/audio";

export function BackgroundMedia({ mediaUrl }: { mediaUrl: string | null }) {
  const [unplayable, setUnplayable] = useState(false);
  useEffect(() => setUnplayable(false), [mediaUrl]);
  if (!mediaUrl) return null;
  const media = parseBackgroundMedia(mediaUrl);
  if (!media) {
    return <p role="alert" className="text-nf-red">La sorgente multimediale della stanza non è valida.</p>;
  }

  return (
    <section className="card w-full max-w-md space-y-3">
      <h2 className="text-xl font-bold">Musica di sottofondo</h2>
      <p className="text-sm text-nf-gray">
        Premi Play per avviare la riproduzione su questo dispositivo.
      </p>
      {media.kind === "youtube" ? (
        <iframe
          className="aspect-video min-h-[200px] w-full rounded-xl"
          src={`https://www.youtube-nocookie.com/embed/${media.videoId}?controls=1&playsinline=1&rel=0`}
          title="Video YouTube di sottofondo"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <>
          <p className="text-sm text-nf-gray">
            Ogni dispositivo avvia l&apos;audio separatamente; il browser potrebbe richiedere un
            tocco prima della riproduzione.
          </p>
          <audio
            className="w-full"
            src={media.url}
            controls
            loop
            preload="none"
            aria-label="Audio di sottofondo della stanza"
            onCanPlay={() => setUnplayable(false)}
            onError={() => setUnplayable(true)}
          >
            Il browser non supporta la riproduzione audio.
          </audio>
          {unplayable && (
            <p role="alert" className="text-nf-red">
              Non riesco a riprodurre questo link. Verifica che sia un file audio HTTPS accessibile
              e supportato dal browser.
            </p>
          )}
        </>
      )}
    </section>
  );
}
