# Database

Schema: `supabase/migrations/001_initial_schema.sql`.

| Tabella | Contenuto |
|---|---|
| `rooms` | codice, host, stato, round corrente e totale, giudice corrente |
| `players` | stanza, utente anonimo, nickname (unico nella stanza), emoji, punteggio |
| `judge_rotation` | ordine dei giudici di ogni stanza |

Host e giudice sono indicati solo in `rooms` (niente flag duplicati in `players`).

## Sicurezza
- Row Level Security attiva: si legge solo la stanza di cui si fa parte.
- Nessuna scrittura diretta dal client: tutto passa da funzioni `security definer` che controllano le regole.
- Realtime attivo su `rooms` e `players`.

## Test (su un Postgres locale vuoto, non su Supabase)
```bash
createdb nftest
psql -d nftest -v ON_ERROR_STOP=1 -f supabase/tests/stub_supabase.sql \
  -f supabase/migrations/001_initial_schema.sql -f supabase/tests/game_test.sql
```
