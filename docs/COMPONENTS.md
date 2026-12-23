# Componenti

| Elemento | Props / valore | Ruolo |
|---|---|---|
| `AccountPanel` | nessuna | registrazione ospite con email verificata, password e accesso account |
| `Logo` | nessuna | titolo |
| `ProfileForm` | `submitLabel, onSubmit(nickname, emoji)` | scelta di nickname ed emoji |
| `Lobby` | `room, players, me, onStart, onLeave, onRoomRefresh` | codice, QR, presenza, selezione dei mazzi, avvio e link TV |
| `Turn` | `room, players, onRoomRefresh` | dado e rilancio, seconda chance, tempo extra, risposte, selezione anonima, reveal e avanzamento |
| `RoomMedia` | `mediaUrl, isHost, onSave` | configura un link audio diretto o YouTube condiviso nella stanza |
| `BackgroundMedia` | `mediaUrl` | mostra il player HTML audio o il player YouTube ufficiale nella stanza e sulla TV |
| `FinalTiebreak` | `room, players, onRoomRefresh` | gestisce le risposte dei finalisti e il voto anonimo della giuria |
| `FinalCard` | `room, players` | mostra vincitori e classifica conclusiva |
| `useRoom(code)` | `room, players, me, loading, error, refresh` | stato sincronizzato, presenza, Realtime e recupero quando la scheda torna visibile |
| `/tv/[token]` | token TV nell'URL | schermo pubblico in sola lettura, aggiornato ogni secondo |
| `error.tsx`, `loading.tsx`, `not-found.tsx` | convenzioni App Router | stati globali di errore, caricamento e pagina non trovata |
