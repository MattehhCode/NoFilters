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
| `next_round` | `p_code, p_round` | host | passa al round successivo o avvia lo spareggio se il primo posto è pari |
| `heartbeat_room` | `p_code` | membro | aggiorna la presenza e trasferisce l'host inattivo |
| `set_room_background_media` | `p_code, p_media_url` | host | imposta o rimuove un link YouTube valido o un URL HTTPS diretto a un file audio |
| `roll_question_card` | `p_code` | giudice corrente | estrae una domanda non ancora usata nella partita |
| `view_room_tv` | `p_token` | token TV | restituisce i dati essenziali in sola lettura |
| `submit_round_question` | `p_code, p_question` | giudice corrente | salva la domanda e avvia il timer server-side di 90 secondi |
| `submit_round_answer` | `p_code, p_answer` | giocatore, escluso il giudice | invia una sola risposta prima della deadline |
| `get_round_state` | `p_code` | membro | fornisce lo stato adatto al ruolo, senza esporre risposte premature |
| `choose_round_winner` | `p_code, p_answer_id` | giudice corrente | sceglie il vincitore, assegna un punto e apre il reveal |
| `skip_round_winner` | `p_code` | giudice corrente, se non ci sono risposte | apre il reveal senza vincitore né punti |
| `submit_final_tiebreak_answer` | `p_code, p_answer` | giocatore a pari punti per il primo posto | invia una sola risposta alla Card Finale |
| `vote_final_tiebreak` | `p_code, p_answer_id` | giocatore non finalista | vota in forma anonima la risposta migliore |
| `get_final_tiebreak_state` | `p_code` | membro | restituisce lo stato dello spareggio senza esporre autori prima del voto |
| `get_final_results` | `p_code` | membro, partita conclusa | restituisce i vincitori definitivi e l'esito dello spareggio |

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
- Il dado pesca carte curate in sei categorie e non ripete le carte già estratte nella stanza.
- I finalisti non possono votare; gli altri giocatori votano una sola volta. Se non c'è una giuria
  esterna o il voto non produce un vincitore unico, il primo posto resta condiviso.
- L'audio di sottofondo è scelto dall'host e condiviso tramite lo stato della stanza. Ogni browser
  riproduce indipendentemente un file audio HTML o il player YouTube ufficiale visibile. La
  riproduzione non è sincronizzata; i link non devono contenere credenziali private.

Il rate limit è per identità Supabase, non per indirizzo IP: non sostituisce la protezione DDoS.
Le richieste che falliscono e annullano una transazione non conservano il contatore.
