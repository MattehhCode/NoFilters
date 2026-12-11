# 🔥 No Filters

Party game per browser: un giudice a turno fa la domanda, gli altri rispondono.

**Stato: settimana 1-2.** Ci sono lobby, ingresso con codice o QR e rotazione dei giudici.
Domande, risposte, timer e punteggi **non ci sono ancora** (vedi [docs/ROADMAP.md](docs/ROADMAP.md)).

## Avvio

Serve Node.js 20.9 o superiore e un progetto [Supabase](https://supabase.com).

1. `npm install`
2. In Supabase: **Authentication → Sign In / Providers → abilita "Allow anonymous sign-ins"**.
3. In **SQL Editor** incolla ed esegui `supabase/migrations/001_initial_schema.sql` (una sola volta).
4. `cp .env.example .env.local` e inserisci URL e chiave anon/publishable. Mai la chiave `service_role`.
5. `npm run dev` e apri http://localhost:3000

## Provarlo

- Servono almeno 3 giocatori. Le schede dello stesso browser condividono l'identità: usa browser diversi,
  finestre in incognito (di browser diversi) o più dispositivi.
- Per il QR da telefono apri il sito dal PC con l'indirizzo di rete (es. `http://192.168.1.10:3000`),
  non con `localhost`: il QR usa l'indirizzo della pagina.

## Struttura

```
src/app/            pagine (home e /room/[code])
src/components/     Lobby, Turn, ProfileForm, Logo
src/lib/            client Supabase e hook useRoom
src/types/          tipi e costanti
supabase/           migrazione e test SQL
docs/               documentazione
```

## Documentazione

[Design](docs/GAME_DESIGN.md) · [Database](docs/DATABASE.md) · [API](docs/API.md) ·
[Componenti](docs/COMPONENTS.md) · [Roadmap](docs/ROADMAP.md)
