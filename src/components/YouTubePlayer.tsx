export function YouTubePlayer({ videoId }: { videoId: string | null }) {
  if (!videoId) return null;

  return (
    <section className="card mx-auto w-full max-w-md space-y-3">
      <h2 className="text-xl font-bold">Musica / video di sottofondo</h2>
      <p className="text-sm text-nf-gray">
        Il video è condiviso nella stanza. Premi Play su ogni dispositivo: il browser potrebbe
        bloccare la riproduzione automatica.
      </p>
      <div className="aspect-video w-full overflow-hidden rounded-xl">
        <iframe
          className="h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?playsinline=1&rel=0`}
          title="Video YouTube di sottofondo"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
        />
      </div>
    </section>
  );
}
