# Operazioni e ripristino

## Deploy

Il workflow `Deploy` viene eseguito su `main` o manualmente. Richiede i seguenti GitHub Secrets:

- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SENTRY_DSN` (opzionale)
- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_PROJECT_REF`
- `SUPABASE_DB_PASSWORD`
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`
- `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` (opzionali)

Poiché il job usa l'ambiente GitHub `production`, configura questi valori in
**Settings → Environments → production → Environment secrets**. Il workflow verifica
i nove secret obbligatori all'inizio e segnala i nomi mancanti prima di avviare build o deploy.

Il workflow installa, controlla e builda prima l'applicazione; poi collega il progetto Supabase,
mostra il dry run e applica le migrazioni; infine pubblica su Vercel. Se i controlli o le
migrazioni falliscono, il deploy applicativo non parte. Mantieni le migrazioni compatibili con
la versione attualmente in produzione.

Il progetto deve essere collegato solo dal workflow usando i GitHub Secrets. Non salvare i file
generati dalla CLI né le password nel repository.

## Rollback applicativo

Promuovi dal dashboard Vercel il deployment precedente o esegui il rollback dalla sezione
Deployments. Non ripristinare una revisione frontend mentre una migrazione del database ha
aggiunto campi o funzioni non compatibili con quella revisione.

## Migrazioni database

Le migrazioni sono forward-only per consentire il deploy aggiornato. Prima di una migrazione
rischiosa creare un backup PITR e annotare un piano di downgrade. Una migrazione distruttiva
va separata dal deploy applicativo e testata su staging.

## Backup e restore Supabase

- Abilita i backup/PITR dal dashboard Supabase.
- Verifica almeno mensilmente un restore in un progetto staging.
- Registra data, progetto, punto temporale, risultato e durata del test.
- Per una perdita accidentale, identifica l'ultimo punto valido prima dell'incidente e ripristina
  il progetto nello staging, verifica migrazioni/dati e poi promuovi il ripristino.

## Osservabilità

Sentry cattura eccezioni React se `NEXT_PUBLIC_SENTRY_DSN` è configurato. Gli eventi applicativi
sono JSON su console con timestamp, livello, servizio e contesto. In produzione usa Vercel Logs
e Supabase Logs per aggregare questi eventi.
