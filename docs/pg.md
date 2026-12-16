# @viberaven/pg

Real PostgreSQL 18 for tests and coding agents. No Docker, no system install.

```
npx -y viberaven@2.0.0 pg -- npm test
```

It starts PostgreSQL in memory, sets `DATABASE_URL` for your command, runs it, stops, and exits with your command's exit code.

Every client connection gets its own PostgreSQL backend inside one WebAssembly process. Two connections can hold two open transactions at once, so connection pools, row locks, deadlock detection and `SERIALIZABLE` behave as they do on a server.

`viberaven pg` is part of [VibeRaven](https://github.com/ohad6k/VibeRaven). This package is the same program on its own: `npx -y @viberaven/pg@0.2.1 -- npm test`.

## Examples

```
# Node test suite
npx -y viberaven@2.0.0 pg -- npm test

# Prisma: migrations need a shadow database, which works
npx -y viberaven@2.0.0 pg -- npx prisma migrate dev --name init

# Django: the test runner creates and drops its own test database
npx -y viberaven@2.0.0 pg -- python manage.py test

# Load a schema first, then run tests
npx -y viberaven@2.0.0 pg --sql supabase/schema.sql -- npm test

# Keep a server running and connect with any client
npx -y viberaven@2.0.0 pg
#   DATABASE_URL=postgresql://postgres@127.0.0.1:54321/postgres?sslmode=disable
psql "postgresql://postgres@127.0.0.1:54321/postgres?sslmode=disable"
```

If your app reads another variable name, map it: `npx -y viberaven@2.0.0 pg -- sh -c 'DB_URL=$DATABASE_URL npm test'`.

In command mode it also sets `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` and `PGSSLMODE`.

## Supabase mode

Run your own supabase-js code and tests against real Postgres 18, with no Docker and no Supabase project.

```
npx -y viberaven@2.0.0 pg --supabase -- npm test
```

It loads a pinned Supabase platform stand-in with the `anon`, `authenticated` and `service_role` roles, the `auth` and `storage` schemas, `auth.uid()`, `auth.role()`, `auth.jwt()` and `auth.email()`, the `extensions` schema with `uuid-ossp` and `pgcrypto`, and the default grants. It applies `supabase/migrations` in name order and skips files outside the `<timestamp>_name.sql` convention.

Each file starts in its own transaction. Ordinary errors roll back the file and the report gives the SQLSTATE and line when available. If a mixed file hits an unavailable extension, the CLI retries one statement at a time with savepoints. Concurrent index operations run outside the transaction when necessary. Review **partly applied** files even when the command exits successfully. The report lists skipped statements and schema substitutions, including in quiet mode.

In mixed files, the vector stand-in stores `real[]` values without dimension checks, distance operators or vector indexes. The pg_cron stand-in records `cron.schedule` calls in `cron.job` and never executes those jobs. A migration containing only an unavailable extension still fails. Use PostgreSQL with the real extensions to test those features.

It serves a PostgREST-compatible API at `SUPABASE_URL/rest/v1` and sets these for your command:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` and `DATABASE_URL`
- the same URL and anon key as `NEXT_PUBLIC_`, `VITE_` and `EXPO_PUBLIC_` variables, and `*_SUPABASE_PUBLISHABLE_KEY`

These override the same names in your shell, so tests never reach a real project by accident. The keys are the Supabase CLI's well-known local keys. To act as a signed-in user, sign a JWT with `SUPABASE_JWT_SECRET`, with `role: authenticated` and `sub` set to the user id.

Each request runs as the role in its JWT, with `request.jwt.claims` set, so row level security behaves as on Supabase. The service role bypasses it. The API and `DATABASE_URL` share one database.

```
# Seed after the migrations
npx -y viberaven@2.0.0 pg --supabase --sql supabase/seed.sql -- npm test

# Keep it running and print the URL and keys in .env form
npx -y viberaven@2.0.0 pg --supabase > .env.test
```

| Option | Default | |
|---|---|---|
| `--supabase` | off | Turn on Supabase mode |
| `--migrations <dir>` | `supabase/migrations` when it exists | Migrations folder |
| `--api-port <n>` | a free port | API port. If it is taken, exit 2 and leave it alone |

What the API covers:

- GET, HEAD, POST, PATCH and DELETE on tables and views, and RPC by POST or GET
- `select` with aliases, casts, JSON paths, embeds (to-one, to-many, many-to-many, `!inner`, `!hint`), to-one spread and `rel(count)`
- every filter operator, `not`, `or` and `and`, and filters, order and limit inside embeds
- order, limit, offset, `Range`, `count=exact`, `single()` and `maybeSingle()`
- insert, bulk insert, upsert with `onConflict` and `ignoreDuplicates`, `missing=default`, update and delete with `return=representation`
- PostgREST error bodies and status codes, JWT checks, and a schema reload after DDL

The tests replay 57 requests recorded from the official PostgREST 16.8 on PostgreSQL 18 and require the same status, Content-Range, Content-Type and body bytes. `count=planned` and `count=estimated` return the exact count. Aggregates other than `rel(count)` return `PGRST123`, as on Supabase, where they are off by default.

Anything else returns HTTP 501 with code `VR501` and the feature's name, never a different answer. That covers PUT, embedding through views, computed fields and relationships, ordering by embedded columns, spread on to-many embeds, embeds on RPC results, limit or order on PATCH and DELETE, bulk RPC calls, CSV, GeoJSON, plain text and EXPLAIN output, the `Prefer` options `tx`, `max-affected`, `handling=strict`, `return=headers-only`, `params=single-object` and `timezone`, and the OpenAPI description.

Supabase Auth, Storage, Realtime, Edge Functions and GraphQL do not run. Their URLs return 501. The `auth` and `storage` tables exist, so migrations, triggers and policies that use them work. Extensions outside PostgreSQL contrib, such as pgvector, pg_cron, pg_net and vault, are not available, and a migration that needs one is reported as failed.

## Options

| Option | Default | |
|---|---|---|
| `-- <command>` | none | Run the command against the database, then stop |
| `--sql <file>` | none | Run a SQL file before starting. Repeatable. A failing file exits 1 with the SQLSTATE |
| `--port <n>` | a free port | Listen on this port. If it is taken, exit 2 and leave it alone |
| `--max-clients <n>` | 32 | Connections at once, up to 90. The next one gets `53300 too many clients` |
| `--quiet` | off | Print only `DATABASE_URL`, or nothing in command mode |

Exit codes: your command's code in command mode; 1 for a failing `--sql` file; 2 for a usage error, a taken port or Node older than 24. A failing migration does not change the exit code.

## Time and size

| | Measured on a Windows laptop |
|---|---|
| First run: download | about 36 MB (the PostgreSQL WebAssembly runtime), 70 MB on disk; npx caches it |
| First run: install from the npm cache | about 4.5 s |
| Engine start, every run | 0.8 to 1.0 s |
| `pg -q -- node -e 0`, warm, end to end | about 1 s; starting it through `npx` adds about 1 s more |

## What it does to your machine

- It listens on 127.0.0.1 only, on a free port unless you pass `--port`. It never connects to or changes an existing PostgreSQL server.
- Data lives in memory. Nothing is written to disk, and the database is gone when the process exits.
- In command mode, Ctrl+C and termination signals go to your command first; the server stops when it exits, and the port closes.
- If the program that started it is killed (a CI job, an agent harness, `npm exec` stopping only its shell), it stops within a second as if the terminal had hung up.
- User `postgres`, no password. Anyone on this machine can connect while it runs, as with a local dev database.

## Compatibility

Tested on Windows 11 and Ubuntu 24.04 with Node 24:

- node-postgres pools, psql, Prisma 6 (`migrate dev`, `generate`, interactive transactions with `FOR UPDATE`), Django 5 (test database, migrations, two threads with `select_for_update`).
- The same lock test as native PostgreSQL 17.12, with the same results: a row update blocks until the holder commits, opposite-order locks give `40P01` to one side, and a `SERIALIZABLE` write skew gives `40001` on commit.
- 64 open transactions on 64 separate backends at once.
- `CREATE EXTENSION`: pgcrypto, uuid-ossp, pg_trgm, citext, hstore, ltree, btree_gin, btree_gist, fuzzystrmatch, unaccent, cube, earthdistance, intarray, tablefunc, moddatetime, isn, seg, lo.

Not available: pgvector, PostGIS, other extensions outside PostgreSQL contrib, and persistence. macOS has not been tested yet. It is one process for tests, agents and local development, not a production server, and nothing here claims it is faster than a native server.

The engine is [@viberaven/sessions](https://www.npmjs.com/package/@viberaven/sessions): PostgreSQL 18.6 compiled to WebAssembly by the PGlite project, with several backends in one instance. Against native PostgreSQL it passes 122 of 124 isolation specs and matched 1,500 of 1,500 real-app interleavings.

## Compared with

| | Real Postgres | One backend per connection | Needs |
|---|---|---|---|
| `viberaven pg` | PostgreSQL 18.6 in WebAssembly | yes | Node 24 |
| Docker / Testcontainers | native | yes | Docker |
| `embedded-postgres` (npm) | native binaries per platform | yes | a supported platform |
| PGlite + `pglite-socket` | PostgreSQL in WebAssembly | no: one session, so a second connection waits until the first commits | Node |
| `pg-mem` | no, a JavaScript emulation | n/a | Node |

Use a native server when you can run one and need full compatibility or speed. Use `viberaven pg` where Docker is not available, such as a coding agent's sandbox, or when you want one npm dependency with no system install.

## Requirements

Node 24 or newer (WebAssembly JSPI; the program enables the flag itself). It installs on Node 20 and 22 as part of the VibeRaven CLI, and says that it needs Node 24 when you run it.

## License

Apache-2.0. The engine includes PostgreSQL (PostgreSQL License) and PGlite (Apache-2.0 / PostgreSQL License); see the notices in [@viberaven/sessions](https://www.npmjs.com/package/@viberaven/sessions).
