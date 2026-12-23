# Design del gioco

## Flusso previsto
`lobby → judge_writing → players_answering → judge_review → reveal → next_round → (spareggio se necessario) → final_results`

## Implementato (settimane 1-6)
`lobby → judge_writing → players_answering → judge_review → reveal → (spareggio se serve) → classifica finale`

- Chi crea la stanza è l'host e gioca anche lui.
- Codice di 4 caratteri, senza quelli ambigui (0/O, 1/I/L).
- Da 3 a 8 giocatori. Il limite corrente è 8; il supporto a più giocatori non è implementato.
- All'avvio l'ordine dei giudici viene mescolato una volta, poi ruota in cerchio per 10 round.
- Non si entra a partita iniziata. Chi ha già un posto rientra ricaricando la pagina.
- Se l'host esce dalla lobby, il ruolo passa al giocatore entrato per primo.
- Un heartbeat ogni 15 secondi mantiene la presenza. Dopo 45 secondi l'host è trasferito
  al giocatore online da più tempo; durante una partita l'host online subentra al giudice offline.
- Le stanze senza attività per 24 ore vengono rimosse ogni 15 minuti.
- Il link TV mostra lo stato della partita in sola lettura tramite token casuale.
- Il giudice scrive una domanda libera (1-300 caratteri) o lancia il dado per ricevere una domanda
  da una delle sei categorie. Le carte non si ripetono nella stessa partita; il giudice può
  modificarle o scriverne una propria. Gli altri giocatori inviano una risposta
  ciascuno (1-500 caratteri), senza poterla modificare o vedere le risposte altrui.
- Il timer di 90 secondi parte quando il database accetta la domanda. Il database rifiuta risposte
  dopo la scadenza; quando tutti rispondono o il tempo termina, il round passa alla valutazione.
- Il giudice sceglie una risposta anonima; la fase reveal mostra autori e vincitore e assegna un punto.
- Se non arriva nessuna risposta, il giudice può aprire il reveal senza vincitore e senza punti.
- Se il giudice è offline da almeno 45 secondi, l'host online può subentrare; l'eventuale risposta
  già inviata dall'host viene rimossa perché non può giudicare se stesso.
- L'host avanza al round successivo dopo il reveal. Se più giocatori sono primi a pari punti, solo
  loro rispondono alla Card Finale; gli altri votano anonimamente. Se manca una giuria esterna,
  non arrivano risposte o il voto resta pari, si mantiene il pari merito.
- La card finale mostra i vincitori e la classifica completa sia nella stanza sia sulla TV.
- La musica accetta un link HTTPS diretto a un file audio oppure un link YouTube. YouTube usa il
  player ufficiale visibile; il video non viene nascosto né convertito in audio.

## Limiti noti
- Se tutti i browser si chiudono, la partita resta in pausa fino al rientro di un giocatore.
- La pulizia programmata richiede `pg_cron`, abilitato dalla migrazione se disponibile nel progetto.
- Non esiste ancora accesso con account: l'identità è anonima e dipende dalla sessione del browser.
- Il limite RPC è per identità, non per IP; non è una protezione contro attacchi distribuiti.
- Il player YouTube è indipendente su ogni dispositivo e può richiedere un tocco per avviare la riproduzione.
