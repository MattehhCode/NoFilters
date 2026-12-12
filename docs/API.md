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

## Realtime
Il canale `room:<CODICE>` ascolta le modifiche a `rooms` e `players` e ricarica lo stato.
Lo stato viene ricaricato anche quando la scheda torna visibile.
La presenza si considera offline dopo 45 secondi; le stanze senza heartbeat per 24 ore
vengono eliminate da `pg_cron` ogni 15 minuti.
