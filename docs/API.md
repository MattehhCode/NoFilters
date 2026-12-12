# API

Non ci sono endpoint REST propri: il client chiama funzioni Postgres con `supabase.rpc`.
Richiedono una sessione (anche anonima).

| Funzione | Parametri | Chi | Effetto |
|---|---|---|---|
| `create_room` | `p_nickname, p_emoji` | chiunque | crea la stanza, restituisce il codice |
| `join_room` | `p_code, p_nickname, p_emoji` | chiunque | entra in lobby |
| `leave_room` | `p_code` | membro, solo in lobby | esce; passa l'host o elimina la stanza vuota |
| `start_game` | `p_code` | host | mescola i giudici, avvia il round 1 |
| `next_round` | `p_code, p_round` | host | passa al giudice successivo o chiude la partita |
| `heartbeat_room` | `p_code` | membro | aggiorna la presenza e trasferisce l'host inattivo |
| `view_room_tv` | `p_token` | token TV | restituisce i dati essenziali in sola lettura |
| `submit_round_question` | `p_code, p_question` | giudice corrente | salva la domanda e avvia il timer server-side di 90 secondi |
| `submit_round_answer` | `p_code, p_answer` | giocatore, escluso il giudice | invia una sola risposta prima della deadline |
| `get_round_state` | `p_code` | membro | fornisce lo stato adatto al ruolo, senza esporre risposte premature |
| `choose_round_winner` | `p_code, p_answer_id` | giudice corrente | sceglie il vincitore, assegna un punto e apre il reveal |
| `skip_round_winner` | `p_code` | giudice corrente, se non ci sono risposte | apre il reveal senza vincitore né punti |

## Realtime
Il canale `room:<CODICE>` ascolta le modifiche a `rooms` e `players` e ricarica lo stato.
Lo stato viene ricaricato anche quando la scheda torna visibile.
La presenza si considera offline dopo 45 secondi; le stanze senza heartbeat per 24 ore
vengono eliminate da `pg_cron` ogni 15 minuti.
Il client interroga `get_round_state` ogni secondo; la deadline e l'accettazione delle risposte
sono decise dal database, non dall'orologio locale. Quando il giudice apre il reveal, l'host
può avanzare con `next_round(p_code, p_round)`.
Se il giudice non invia heartbeat per 45 secondi e l'host è online, `get_round_state` gli
trasferisce automaticamente il ruolo; un'eventuale risposta dell'host viene rimossa.
