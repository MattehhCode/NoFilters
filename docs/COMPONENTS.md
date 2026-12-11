# Componenti

| Elemento | Props / valore | Ruolo |
|---|---|---|
| `Logo` | nessuna | titolo |
| `ProfileForm` | `submitLabel, onSubmit(nickname, emoji)` | scelta di nickname ed emoji |
| `Lobby` | `room, players, me, onStart, onLeave` | codice, QR, giocatori, avvio |
| `Turn` | `room, players, me, onNext` | giudice di turno e avanzamento |
| `useRoom(code)` | `room, players, me, loading, error, refresh` | stato sincronizzato della stanza |
