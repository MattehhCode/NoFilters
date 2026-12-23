# No Filters

Party game multiplayer per browser. A ogni round un giudice scrive una domanda, gli altri
giocatori inviano una risposta entro il timer e il giudice sceglie la vincitrice.

**Stato:** settimane 1–6 della roadmap. Il progetto include lobby, stanze con codice e QR,
rotazione dei giudici, dado delle domande, risposte, timer server-side, reveal, spareggio per il
primo posto e classifica finale.
Le funzioni pianificate sono elencate nella [roadmap](docs/ROADMAP.md).

L'host può impostare un link HTTPS diretto a un file audio pubblico oppure un link YouTube. I video
YouTube vengono riprodotti nel player ufficiale visibile, senza estrarre l'audio separatamente.

## Requisiti

- Node.js 20.9 o superiore
- npm
- Supabase CLI per lo sviluppo locale o per applicare le migrazioni al progetto hosted
- Docker per avviare lo stack Supabase locale

## Avvio locale

1. Installa le dipendenze:

   ```powershell
   npm install
   ```

2. Installa la [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)
   e avvia il database locale:

   ```powershell
   supabase start
   supabase db reset
   supabase status -o env
   ```

   La configurazione locale abilita già l'accesso anonimo. `db reset` ricrea il database e
   applica tutte le migrazioni; usalo solo se non devi conservare dati locali.

3. Crea il file di configurazione:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   Inserisci in `.env.local` l'URL Supabase e la chiave anon/publishable mostrati dallo status.
   Non inserire mai `service_role` o credenziali database in variabili `NEXT_PUBLIC_*`.

4. Avvia il sito:

   ```powershell
   npm run dev
   ```

   Apri `http://localhost:3000`.

## Collegare un progetto Supabase hosted

1. Nel dashboard abilita **Authentication → Sign In / Providers → Allow anonymous sign-ins**.
2. Accedi alla CLI e collega il progetto:

   ```powershell
   supabase login
   supabase link --project-ref <PROJECT_REF>
   supabase db push
   ```

   La CLI chiederà la password del database. Usa `db push` per mantenere la cronologia delle
   migrazioni; evita di eseguire gli stessi file manualmente in SQL Editor.
3. Imposta URL e chiave anon/publishable hosted in `.env.local`, quindi avvia Next.js.

## Provare una partita

- Servono almeno 3 giocatori.
- Le schede dello stesso browser condividono l'identità anonima: usa browser o dispositivi diversi.
- Per aprire il QR da un telefono, visita il sito dal computer usando il suo indirizzo di rete,
  ad esempio `http://192.168.1.10:3000`.
- Il link TV è di sola lettura; chiunque abbia il token può vedere i dati mostrati sullo schermo.

## Comandi

| Comando | Descrizione |
|---|---|
| `npm run dev` | Avvia Next.js in sviluppo |
| `npm run build` | Crea la build di produzione |
| `npm run start` | Avvia la build di produzione |
| `npm run typecheck` | Esegue il controllo TypeScript |
| `npm run test:e2e` | Esegue i test Playwright; richiede Chromium (`npx playwright install chromium`) |
| `npm run test:db` | Esegue i test SQL su un database PostgreSQL vuoto chiamato `nftest` |
| `npm audit` | Controlla le dipendenze npm |

`test:db` crea ruoli e una publication: non lanciarlo su Supabase o su database con dati.

## Struttura

```text
src/app/                 Pagine Next.js e schermate di errore/caricamento
src/components/          Lobby, form e flusso del round
src/lib/                 Client Supabase, stato stanza, configurazione e logging
src/types/               Tipi e stato del gioco
supabase/migrations/     Schema e regole SQL, ordinate per timestamp
supabase/tests/          Test d'integrazione PostgreSQL
tests/e2e/               Test browser Playwright
docs/                    Design, API, database, componenti e operazioni
```

## Documentazione

- [Design e regole del gioco](docs/GAME_DESIGN.md)
- [API RPC e aggiornamenti realtime](docs/API.md)
- [Schema, migrazioni e test database](docs/DATABASE.md)
- [Componenti e responsabilità](docs/COMPONENTS.md)
- [Roadmap](docs/ROADMAP.md)
- [CI, deploy, backup e ripristino](docs/OPERATIONS.md)

## CI e deploy

La CI verifica dipendenze, tipi, build, test E2E e test SQL. Il workflow di deploy su `main`
richiede GitHub Secrets per Supabase e Vercel, esegue prima i controlli, applica le migrazioni
e poi pubblica il sito. La configurazione richiesta è descritta in
[docs/OPERATIONS.md](docs/OPERATIONS.md).
