# API

Il progetto non espone route REST personalizzate. Il browser chiama funzioni PostgreSQL tramite
`supabase.rpc`; le funzioni che modificano la partita verificano identità, appartenenza e ruolo
lato database. È richiesta una sessione Supabase, anche anonima.

| Funzione | Parametri | Chi | Effetto |
|---|---|---|---|
| `create_room` | `p_nickname, p_emoji` | chiunque | crea la stanza, restituisce il codice |
| `join_room` | `p_code, p_nickname, p_emoji` | chiunque | entra in lobby |
| `leave_room` | `p_code` | membro, solo in lobby | esce; passa l'host o elimina la stanza vuota |
| `start_game` | `p_code` | host | mescola i giudici, avvia il round 1 |
| `next_round` | `p_code, p_round` | host | passa al giudice successivo o chiude la partita |
| `heartbeat_room` | `p_code` | membro | aggiorna la presenza e trasferisce l'host inattivo |
| `set_room_background_audio` | `p_code, p_audio_url` | host | imposta o rimuove un URL HTTPS diretto a un file audio |
| `view_room_tv` | `p_token` | token TV | restituisce i dati essenziali in sola lettura |
| `submit_round_question` | `p_code, p_question` | giudice corrente | salva la domanda e avvia il timer server-side di 90 secondi |
| `submit_round_answer` | `p_code, p_answer` | giocatore, escluso il giudice | invia una sola risposta prima della deadline |
| `get_round_state` | `p_code` | membro | fornisce lo stato adatto al ruolo, senza esporre risposte premature |
| `choose_round_winner` | `p_code, p_answer_id` | giudice corrente | sceglie il vincitore, assegna un punto e apre il reveal |
| `skip_round_winner` | `p_code` | giudice corrente, se non ci sono risposte | apre il reveal senza vincitore né punti |

Le domande sono limitate a 300 caratteri, le risposte a 500. Il database accetta una sola
risposta per giocatore e round; una risposta inviata non può essere modificata. Il timer dura
90 secondi e la scadenza viene confrontata con l'orologio PostgreSQL.

## Realtime e sincronizzazione

- Il canale `room:<CODICE>` ascolta le modifiche a `rooms` e `players`; il client ricarica lo stato
  anche quando la scheda torna visibile.
- Il client aggiorna la presenza ogni 15 secondi; dopo 45 secondi senza heartbeat un giocatore è
  considerato offline.
- `get_round_state` viene interrogata ogni secondo e restituisce il tempo rimanente calcolato dal
  database. I client non decidono autonomamente se una risposta è in tempo.
- Se il giudice è offline da almeno 45 secondi, l'host online subentra automaticamente. La
  rotazione mantiene il giudice previsto e rimuove un'eventuale risposta dell'host.
- `pg_cron` elimina stanze inattive da 24 ore e contatori rate-limit scaduti ogni 15 minuti.
- L'audio di sottofondo è scelto dall'host e condiviso tramite lo stato della stanza. Ogni browser
  usa un player audio HTML separato e può richiedere un tocco su Play; la riproduzione non è sincronizzata.
  Il link diretto è visibile ai giocatori e alla TV: deve essere pubblico e non contenere credenziali private.

Il rate limit è per identità Supabase, non per indirizzo IP: non sostituisce la protezione DDoS.
Le richieste che falliscono e annullano una transazione non conservano il contatore.
