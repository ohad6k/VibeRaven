---
name: real-postgres
description: "Use when tests, migrations or a dev server need PostgreSQL and none is reachable: no Docker, no local Postgres, a cloud sandbox or CI without services. Runs the command against real PostgreSQL 18 started by VibeRaven in one step, with one backend per connection, so connection pools, row locks and transactions behave like a server."
---

# VibeRaven: Real Postgres for tests and agents

When a command needs PostgreSQL and none is running, wrap the command:

```
npx -y viberaven@1.21.0 pg -- <command>
```

Examples:

```
npx -y viberaven@1.21.0 pg -- npm test
npx -y viberaven@1.21.0 pg -- npx prisma migrate dev --name init
npx -y viberaven@1.21.0 pg -- python manage.py test
npx -y viberaven@1.21.0 pg --sql supabase/schema.sql -- npm test
```

It starts PostgreSQL 18 in memory (WebAssembly, 127.0.0.1, a free port), sets `DATABASE_URL`, `PGHOST`, `PGPORT`, `PGUSER` and `PGDATABASE` for that command only, runs it, then stops and exits with the command's exit code. `npx -y @viberaven/pg@0.1.0` is the same program without the rest of VibeRaven.

Rules:
- Use it for tests, migrations and local runs. Never point production config at it, and never copy its `DATABASE_URL` into `.env` files.
- The database starts empty every run. Load the schema through the app's own migrations or `--sql <file>`.
- If the app reads another variable, map it inline: `npx -y viberaven@1.21.0 pg -- sh -c 'DB_URL=$DATABASE_URL npm test'`.
- Needs Node 24 or newer. If Node is older, tell the person instead of installing Node.
- `CREATE EXTENSION` works for pgcrypto, uuid-ossp, pg_trgm, citext, hstore, ltree and other contrib modules. pgvector and PostGIS are not available; say so if a migration needs them.
- If a test fails, report it as an app result. A database problem shows as a connection error or a missing extension.

Next skill: for a launch review of a Vercel + Supabase app, use `viberaven` (`npx -y viberaven@1.21.0 check`).
