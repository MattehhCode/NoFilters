"use client";

import { useEffect } from "react";
import { logEvent } from "@/lib/logger";
import * as Sentry from "@sentry/nextjs";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    logEvent("error", "Next route rendered an error", {
      error: error.message,
      digest: error.digest,
    });
    Sentry.captureException(error);
  }, [error]);

  return (
    <section className="card text-center" role="alert">
      <h1 className="text-2xl font-bold">Qualcosa è andato storto</h1>
      <p className="my-4 text-nf-gray">Riprova; se il problema continua, ricarica la pagina.</p>
      <button className="btn" onClick={reset}>Riprova</button>
    </section>
  );
}
