# Database

Schema iniziale: `supabase/migrations/20261212063650_new-migration.sql`.
Migrazione di affidabilità e vista TV: `supabase/migrations/20261212081500_resilience_and_tv.sql`.
Setup `pg_cron` e pulizia programmata: `supabase/migrations/20261212082300_pg_cron_setup.sql`.
Domande, risposte, timer e reveal: `supabase/migrations/20261212110000_questions_answers_reveal.sql`.
Indici delle query ad alta frequenza: `supabase/migrations/20261212114500_indexes.sql`.
Rate limit concorrente e pulizia dei contatori: `supabase/migrations/20261212131500_rate_limit_maintenance.sql`.
La precedente migrazione YouTube, ora sostituita: `supabase/migrations/20261214110000_youtube_background.sql`.
Audio di sottofondo via URL diretto: `supabase/migrations/20261223110000_background_audio_url.sql`.
Player audio/YouTube e campo media unificato: `supabase/migrations/20261223113000_background_media_youtube.sql`.
Dado delle domande e spareggio finale: `supabase/migrations/20261223120000_question_dice_final_tiebreak.sql`.

| Tabella | Contenuto |
|---|---|
| `rooms` | codice, token TV, host, stato, round corrente e totale, giudice corrente, URL media, ultima attività |
| `players` | stanza, utente anonimo, nickname (unico nella stanza), emoji, punteggio, ultimo heartbeat |
| `judge_rotation` | ordine dei giudici di ogni stanza |
| `game_rounds` | giudice, domanda, deadline e risposta vincente per round |
| `round_answers` | una risposta per giocatore e round; lettura filtrata tramite RPC |
| `question_cards` | carte curate per il dado, non esposte direttamente ai client |
| `final_tiebreaks` | finalisti, carta finale, stato e vincitori dello spareggio |
| `final_tiebreak_answers` | risposte dei finalisti; autori nascosti durante il voto |
| `final_tiebreak_votes` | un voto anonimo per ogni giocatore non finalista |
| `rpc_rate_limits` | contatori per identità, azione e finestra temporale contro abuso delle RPC |

Host e giudice sono indicati solo in `rooms` (niente flag duplicati in `players`).

## Sicurezza
- Row Level Security attiva: si legge solo la stanza di cui si fa parte.
- Nessuna scrittura diretta dal client: tutto passa da funzioni `security definer` che controllano le regole.
- Realtime attivo su `rooms` e `players`.
- Il token TV concede solo lettura dei dati essenziali della stanza.
- L'host può impostare un URL HTTPS diretto a un file audio oppure un link YouTube valido. Il player
  YouTube ufficiale resta visibile; l'app non estrae né riproduce tracce audio separatamente.
- I link sono condivisi con i giocatori e con la TV in sola lettura; non usare URL con credenziali private.
- Il dado pesca carte non ancora usate nella stanza; le estrazioni vengono registrate nel round dal server.
- La Card Finale si attiva solo se più giocatori condividono il punteggio massimo. I finalisti rispondono,
  gli altri giocatori votano; nei casi senza giuria o con voto ancora pari si conservano i co-vincitori.
- `pg_cron` rimuove le stanze inattive da 24 ore.
- La deadline viene calcolata in PostgreSQL e le risposte duplicate o tardive sono rifiutate.
- Gli autori delle risposte non sono restituiti al giudice prima della scelta del vincitore.
- Se il timer scade senza risposte, il giudice può chiudere il round senza assegnare punti.
- `get_round_state` trasferisce automaticamente il ruolo all'host online dopo 45 secondi di
  assenza del giudice; la rotazione conserva il giudice programmato.
- Le RPC critiche applicano limiti per identità autenticata. Non sono un limite per IP né una
  protezione DDoS; gli errori che annullano una transazione non persistono il relativo contatore.
- I contatori più vecchi di 24 ore vengono rimossi ogni 15 minuti da `pg_cron`.

## Test (su un Postgres locale vuoto, non su Supabase)

Richiedono PostgreSQL, `createdb` e `psql`. Crea un database usa-e-getta e poi esegui
il comando npm:

```bash
createdb nftest
npm run test:db
```

Il test crea ruoli e una publication e non è progettato per essere eseguito su Supabase
o su database con dati preesistenti. Per rieseguirlo, prepara un nuovo database vuoto.

Le migrazioni sono ordinate per timestamp. In locale usare `supabase db reset`; su un progetto
hosted usare `supabase link` e `supabase db push`, così la cronologia delle migrazioni resta
sincronizzata. Evitare di eseguire le migrazioni a mano in SQL Editor se poi si userà `db push`.
