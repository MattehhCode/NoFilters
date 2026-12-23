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
export function ensureUser(): Promise<string> {
  signingIn ??= (async () => {
    const { data } = await supabase().auth.getSession();
    if (data.session) return data.session.user.id;
    const res = await supabase().auth.signInAnonymously();
    if (res.error) throw res.error;
    return res.data.user!.id;
  })().catch((e) => {
    signingIn = undefined;
    throw e;
  });
  return signingIn;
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
