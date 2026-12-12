# Database

Schema iniziale: `supabase/migrations/20261212063650_new-migration.sql`.
Migrazione di affidabilità e vista TV: `supabase/migrations/20261212081500_resilience_and_tv.sql`.
Setup `pg_cron` e pulizia programmata: `supabase/migrations/20261212082300_pg_cron_setup.sql`.
Domande, risposte, timer e reveal: `supabase/migrations/20261212110000_questions_answers_reveal.sql`.

| Tabella | Contenuto |
|---|---|
| `rooms` | codice, token TV, host, stato, round corrente e totale, giudice corrente, ultima attività |
| `players` | stanza, utente anonimo, nickname (unico nella stanza), emoji, punteggio, ultimo heartbeat |
| `judge_rotation` | ordine dei giudici di ogni stanza |
| `game_rounds` | giudice, domanda, deadline e risposta vincente per round |
| `round_answers` | una risposta per giocatore e round; lettura filtrata tramite RPC |

Host e giudice sono indicati solo in `rooms` (niente flag duplicati in `players`).

## Sicurezza
- Row Level Security attiva: si legge solo la stanza di cui si fa parte.
- Nessuna scrittura diretta dal client: tutto passa da funzioni `security definer` che controllano le regole.
- Realtime attivo su `rooms` e `players`.
- Il token TV concede solo lettura dei dati essenziali della stanza.
- `pg_cron` rimuove le stanze inattive da 24 ore.
- La deadline viene calcolata in PostgreSQL e le risposte duplicate o tardive sono rifiutate.
- Gli autori delle risposte non sono restituiti al giudice prima della scelta del vincitore.
- Se il timer scade senza risposte, il giudice può chiudere il round senza assegnare punti.
- `get_round_state` trasferisce automaticamente il ruolo all'host online dopo 45 secondi di
  assenza del giudice; la rotazione conserva il giudice programmato.

## Test (su un Postgres locale vuoto, non su Supabase)

Richiedono PostgreSQL, `createdb` e `psql`. Crea un database usa-e-getta e poi esegui
il comando npm:

```bash
createdb nftest
npm run test:db
```

Il test crea ruoli e una publication e non è progettato per essere eseguito su Supabase
o su database con dati preesistenti. Per rieseguirlo, prepara un nuovo database vuoto.
