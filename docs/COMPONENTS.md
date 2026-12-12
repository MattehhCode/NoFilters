# Componenti

| Elemento | Props / valore | Ruolo |
|---|---|---|
| `Logo` | nessuna | titolo |
| `ProfileForm` | `submitLabel, onSubmit(nickname, emoji)` | scelta di nickname ed emoji |
| `Lobby` | `room, players, me, onStart, onLeave` | codice, QR, presenza, avvio e link TV |
| `Turn` | `room, players` | domanda del giudice, risposte a tempo, selezione anonima, reveal e avanzamento |
| `useRoom(code)` | `room, players, me, loading, error, refresh` | stato sincronizzato della stanza |
| `/tv/[token]` | token TV nell'URL | schermo pubblico in sola lettura, aggiornato ogni secondo |
