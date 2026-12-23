"use client";

import { useState } from "react";

export function BackgroundAudio({ audioUrl }: { audioUrl: string | null }) {
  const [unplayable, setUnplayable] = useState(false);
  if (!audioUrl) return null;

  return (
    <section className="card w-full max-w-md space-y-3">
      <h2 className="text-xl font-bold">Musica di sottofondo</h2>
      <p className="text-sm text-nf-gray">
        Premi Play per ascoltare. Ogni dispositivo avvia l&apos;audio separatamente; il browser
        potrebbe richiedere un tocco prima della riproduzione.
      </p>
      <audio
        className="w-full"
        src={audioUrl}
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
    </section>
  );
}
