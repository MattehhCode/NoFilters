# Design del gioco

## Flusso completo (obiettivo)
`lobby → judge_writing → players_answering → judge_review → reveal → next_round → final_results`

## Implementato nella settimana 1-2
`lobby → judge_writing → (avanzamento manuale dell'host) → ended`

- Chi crea la stanza è l'host e gioca anche lui.
- Codice di 4 caratteri, senza quelli ambigui (0/O, 1/I/L).
- Da 3 a 8 giocatori. Il design originale parla di 4-16: 8 è il limite gratuito, 16 sarà del Pass.
- All'avvio l'ordine dei giudici viene mescolato una volta, poi ruota in cerchio per 10 round.
- Non si entra a partita iniziata. Chi ha già un posto rientra ricaricando la pagina.
- Se l'host esce dalla lobby, il ruolo passa al giocatore entrato per primo.
- Un heartbeat ogni 15 secondi mantiene la presenza; dopo 45 secondi l'host è trasferito
  al giocatore online da più tempo e i giudici offline vengono saltati.
- Le stanze senza attività per 24 ore vengono rimosse ogni 15 minuti.
- Il link TV mostra lo stato della partita in sola lettura tramite token casuale.

## Limiti noti
- Se tutti i browser si chiudono, la partita resta in pausa fino al rientro di un giocatore.
- La pulizia programmata richiede `pg_cron`, abilitato dalla migrazione se disponibile nel progetto.
