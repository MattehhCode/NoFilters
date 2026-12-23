# Componenti

| Elemento | Props / valore | Ruolo |
|---|---|---|
| `Logo` | nessuna | titolo |
| `ProfileForm` | `submitLabel, onSubmit(nickname, emoji)` | scelta di nickname ed emoji |
| `Lobby` | `room, players, me, onStart, onLeave` | codice, QR, presenza, avvio e link TV |
| `Turn` | `room, players` | domanda del giudice, risposte a tempo, selezione anonima, reveal e avanzamento |
| `RoomAudio` | `audioUrl, isHost, onSave` | configura un link audio HTTPS condiviso nella stanza |
| `BackgroundAudio` | `audioUrl` | player audio HTML, riutilizzato nella stanza e sulla TV |
| `useRoom(code)` | `room, players, me, loading, error, refresh` | stato sincronizzato, presenza, Realtime e recupero quando la scheda torna visibile |
| `/tv/[token]` | token TV nell'URL | schermo pubblico in sola lettura, aggiornato ogni secondo |
| `error.tsx`, `loading.tsx`, `not-found.tsx` | convenzioni App Router | stati globali di errore, caricamento e pagina non trovata |
