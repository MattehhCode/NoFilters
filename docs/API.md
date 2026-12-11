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

## Realtime
Il canale `room:<CODICE>` ascolta le modifiche a `rooms` e `players` e ricarica lo stato.
Lo stato viene ricaricato anche quando la scheda torna visibile.
