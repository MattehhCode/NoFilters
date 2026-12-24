# Componenti

| Elemento | Props / valore | Ruolo |
|---|---|---|
| `Home` | nessuna | crea o raggiunge una stanza; mostra istruzioni e accesso account opzionale |
| `AccountPanel` | nessuna | account ospite, verifica email, accesso e recupero password |
| `Logo` | nessuna | titolo |
| `ProfileForm` | `submitLabel, onSubmit(nickname, emoji)` | scelta di nickname ed emoji |
| `Lobby` | `room, players, me, onStart, onLeave, onRoomRefresh` | codice copiabile, QR, invito condivisibile, presenza, mazzi nel pannello rapido, avvio, TV e uscita |
| `Turn` | `room, players, onRoomRefresh` | dado e rilancio, seconda chance, tempo extra, risposte, selezione anonima, reveal e avanzamento |
| `RoomMedia` | `mediaUrl, isHost, onSave` | pannello rapido per riprodurre e configurare l'audio condiviso |
| `BackgroundMedia` | `mediaUrl` | mostra il player HTML audio o il player YouTube ufficiale nella stanza e sulla TV |
| `FinalTiebreak` | `room, players, onRoomRefresh` | gestisce le risposte dei finalisti e il voto anonimo della giuria |
| `FinalCard` | `room, players, me` | mostra vincitori, domanda/risposta vincente, card PNG condivisibile, rivincita dell'host e creazione stanza per ogni giocatore |
| `useRoom(code)` | `room, players, me, loading, error, refresh` | stato sincronizzato, presenza, Realtime e recupero quando la scheda torna visibile |
| `/tv/[token]` | token TV nell'URL | schermo pubblico in sola lettura, aggiornato ogni secondo |
| `error.tsx`, `loading.tsx`, `not-found.tsx` | convenzioni App Router | stati globali di errore, caricamento e pagina non trovata |
