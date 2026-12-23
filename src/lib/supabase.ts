import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

export function supabase() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error("Configura .env.local (vedi .env.example)");
    client = createClient(url, key);
  }
  return client;
}

let signingIn: Promise<string> | undefined;

/** Accesso anonimo: ogni browser ha la sua identità, senza registrazione. */
export async function ensureUser(): Promise<string> {
  const { data, error } = await supabase().auth.getSession();
  if (error) throw error;
  if (data.session) return data.session.user.id;
  if (signingIn) return signingIn;

  signingIn = supabase().auth.signInAnonymously().then(({ data: result, error: signInError }) => {
    if (signInError) throw signInError;
    if (!result.user) throw new Error("Impossibile creare la sessione ospite");
    return result.user.id;
  });
  try {
    return await signingIn;
  } finally {
    signingIn = undefined;
  }
}

export async function rpc<T = void>(fn: string, args: Record<string, unknown>): Promise<T> {
  await ensureUser();
  const { data, error } = await supabase().rpc(fn, args);
  if (error?.code === "PGRST202") {
    throw new Error(
      "Configurazione Supabase incompleta: manca una funzione del gioco. Applica le migrazioni aggiornate e ricarica la pagina.",
    );
  }
  if (error) throw new Error(error.message);
  return data as T;
}
