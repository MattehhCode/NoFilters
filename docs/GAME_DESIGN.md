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

## Limiti noti
- Se l'host chiude il browser a partita iniziata, nessun altro può far avanzare i turni.
- Un giocatore disconnesso resta in rotazione.
- Le stanze abbandonate non vengono cancellate automaticamente.
- La schermata TV separata non c'è ancora.
