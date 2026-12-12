# 🔥 No Filters

Party game per browser: un giudice a turno fa la domanda, gli altri rispondono.

**Stato: settimana 1-4.** Sono disponibili lobby, ingresso con codice o QR, rotazione dei giudici,
domande, risposte, timer server-side, scelta anonima e reveal (vedi [docs/ROADMAP.md](docs/ROADMAP.md)).

## Avvio

Serve Node.js 20.9 o superiore e un progetto [Supabase](https://supabase.com).

1. `npm install`
2. Scegli come usare Supabase:
   - **Locale:** installa la [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started),
     poi esegui `supabase start`, `supabase db reset` e `supabase status -o env`.
     La configurazione locale abilita già gli accessi anonimi.
   - **Hosted:** abilita **Authentication → Sign In / Providers → Allow anonymous sign-ins**
     ed esegui in **SQL Editor**, in ordine, tutti i file in `supabase/migrations/`.
3. Copia `.env.example` in `.env.local` (`Copy-Item .env.example .env.local` in PowerShell)
   e imposta URL e chiave anon/publishable del progetto. Per il locale usa i valori mostrati
   da `supabase status -o env`. Non usare mai la chiave `service_role`.
4. `npm run dev` e apri http://localhost:3000

## Provarlo

- Servono almeno 3 giocatori. Le schede dello stesso browser condividono l'identità: usa browser diversi,
  finestre in incognito (di browser diversi) o più dispositivi.
- Per il QR da telefono apri il sito dal PC con l'indirizzo di rete (es. `http://192.168.1.10:3000`),
  non con `localhost`: il QR usa l'indirizzo della pagina.

## Test del database

I test SQL richiedono PostgreSQL e `psql`. Crea un database locale **vuoto e usa-e-getta**
chiamato `nftest`, poi esegui `npm run test:db`. I test creano ruoli e una publication:
non eseguirli su un database Supabase o su un database con dati esistenti. Per ripeterli,
usa un nuovo database vuoto.

## Struttura

```
src/app/            pagine (home, /room/[code] e /tv/[token])
src/components/     Lobby, Turn, ProfileForm, Logo
src/lib/            client Supabase e hook useRoom
src/types/          tipi e costanti
supabase/           migrazione e test SQL
docs/               documentazione
```

## Documentazione

[Design](docs/GAME_DESIGN.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) ·
[Componenti](docs/COMPONENTS.md) · [Roadmap](docs/ROADMAP.md)

Le stanze usano heartbeat e passaggio host automatico; quelle inattive da 24 ore
vengono rimosse ogni 15 minuti tramite `pg_cron`. La migrazione dedicata abilita
l'estensione se disponibile nel progetto e configura il job; se non lo è, segnala
esplicitamente di abilitarla in Supabase. La vista TV è raggiungibile dal link
condivisibile presente nella lobby e durante la partita.
