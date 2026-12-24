# API

Il progetto non espone route REST personalizzate. Il browser chiama funzioni PostgreSQL tramite
`supabase.rpc`; le funzioni che modificano la partita verificano identità, appartenenza e ruolo
lato database. È richiesta una sessione Supabase, anche anonima.

| Funzione | Parametri | Chi | Effetto |
|---|---|---|---|
| `create_room` | `p_nickname, p_emoji` | chiunque | crea la stanza, restituisce il codice |
| `create_rematch_room` | `p_code` | host, partita conclusa | crea una nuova lobby conservando round, mazzi e musica; i giocatori rientrano dal nuovo invito |
| `join_room` | `p_code, p_nickname, p_emoji` | chiunque | entra in lobby |
| `leave_room` | `p_code` | membro, solo in lobby | esce; passa l'host o elimina la stanza vuota |
| `start_game` | `p_code` | host | mescola i giudici, avvia il round 1 |
| `next_round` | `p_code, p_round` | host | passa al round successivo o avvia lo spareggio se il primo posto è pari |
| `heartbeat_room` | `p_code` | membro | aggiorna la presenza e trasferisce l'host inattivo |
| `set_room_background_media` | `p_code, p_media_url` | host | imposta o rimuove un link YouTube valido o un URL HTTPS diretto a un file audio |
| `get_question_pack_catalog` | nessuno | giocatore autenticato, anche ospite | restituisce i mazzi attivi e quelli utilizzabili dall'identità corrente |
| `set_room_question_packs` | `p_code, p_pack_ids` | host, solo in lobby | sceglie i mazzi che il dado e la Card Finale useranno nella partita |
| `roll_question_card` | `p_code` | giudice corrente | estrae una domanda non ancora usata dai mazzi selezionati; permette un solo rilancio per partita |
| `view_room_tv` | `p_token` | token TV | restituisce i dati essenziali in sola lettura |
| `submit_round_question` | `p_code, p_question` | giudice corrente | salva la domanda e avvia il timer server-side di 90 secondi |
| `submit_round_answer` | `p_code, p_answer` | giocatore, escluso il giudice | invia una risposta prima della deadline |
| `edit_round_answer` | `p_code, p_answer` | giocatore che ha già risposto, escluso il giudice | usa la seconda chance per modificare una sola volta la propria risposta |
| `extend_answer_time` | `p_code` | giudice corrente | aggiunge 15 secondi al timer, una sola volta per partita |
| `get_round_state` | `p_code` | membro | fornisce lo stato adatto al ruolo, senza esporre risposte premature |
| `choose_round_winner` | `p_code, p_answer_id` | giudice corrente | sceglie il vincitore, assegna un punto e apre il reveal |
| `skip_round_winner` | `p_code` | giudice corrente, se non ci sono risposte | apre il reveal senza vincitore né punti |
| `submit_final_tiebreak_answer` | `p_code, p_answer` | giocatore a pari punti per il primo posto | invia una sola risposta alla Card Finale |
| `vote_final_tiebreak` | `p_code, p_answer_id` | giocatore non finalista | vota in forma anonima la risposta migliore |
| `get_final_tiebreak_state` | `p_code` | membro | restituisce lo stato dello spareggio senza esporre autori prima del voto |
| `get_final_results` | `p_code` | membro, partita conclusa | restituisce vincitori, esito dello spareggio e domanda/risposta dell'ultimo round con risposta vincente |

Le domande sono limitate a 300 caratteri, le risposte a 500. Ogni giocatore può inviare una sola
risposta per round e modificarla una sola volta con la seconda chance, prima della deadline. Il
timer parte da 90 secondi; il giudice può aggiungere 15 secondi una volta per partita. Le scadenze
vengono confrontate con l'orologio PostgreSQL.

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
- Il mazzo base e "Serata tra amici" sono gratuiti durante il beta test. L'host seleziona i mazzi
  in lobby; gli ospiti non devono possedere i pacchetti selezionati. Il database verifica i diritti
  per qualsiasi pacchetto non gratuito.
- Il rilancio del dado e il tempo extra sono poteri condivisi, ciascuno una volta per partita;
  la seconda chance è una volta per giocatore e partita. I relativi RPC ne impediscono il riuso.
- La registrazione collega l'email all'identità ospite esistente, richiede la verifica dell'indirizzo
  e poi l'impostazione di una password di almeno 8 caratteri. Il login a un account preesistente
  sostituisce la sessione ospite e non trasferisce eventuali partite.
- Dalla modalità di accesso, il recupero password invia un link Supabase con redirect all'origine
  corrente. Il link valido emette `PASSWORD_RECOVERY` e permette di impostare una nuova password;
  l'origine deve essere presente nella redirect allow list Supabase.
- L'immagine finale si può condividere come PNG sui browser che supportano la condivisione file;
  gli altri scaricano il file. L'invito della lobby usa la condivisione nativa o copia il link.
- I finalisti non possono votare; gli altri giocatori votano una sola volta. Se non c'è una giuria
  esterna o il voto non produce un vincitore unico, il primo posto resta condiviso.
- L'audio di sottofondo è scelto dall'host e condiviso tramite lo stato della stanza. Ogni browser
  riproduce indipendentemente un file audio HTML o il player YouTube ufficiale visibile. La
  riproduzione non è sincronizzata; i link non devono contenere credenziali private.

Il rate limit è per identità Supabase, non per indirizzo IP: non sostituisce la protezione DDoS.
Le richieste che falliscono e annullano una transazione non conservano il contatore.
Il checkout non è ancora implementato: gli account verificati e la tabella dei diritti preparano
la fase di monetizzazione, ma non vengono simulati acquisti.
