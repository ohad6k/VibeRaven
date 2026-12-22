# @viberaven/pg

VibeRaven starts a temporary PostgreSQL 18 database for local development and integration tests. Run a Node.js test suite without Docker, use pgvector for [document retrieval](../examples/workspace-search), or [check two database connections in Vitest](#can-another-connection-claim-a-locked-row).

```
npx -y viberaven@2.0.2 pg -- npm test
```

It starts PostgreSQL in memory, sets `DATABASE_URL` for your command, runs it, stops, and exits with your command's exit code.

Every client connection gets its own PostgreSQL backend inside one WebAssembly process. Two connections can hold two open transactions at once, so connection pools, row locks, deadlock detection and `SERIALIZABLE` behave as they do on a server.

`viberaven pg` is part of [VibeRaven](https://github.com/ohad6k/VibeRaven). This package is the same program on its own: `npx -y @viberaven/pg@0.2.3 -- npm test`.

## Run the tests that were skipped

Check the test setup and get permission before downloading or running code. An existing server may already be sufficient. If a suite reads `TEST_DATABASE_URL`, `DATABASE_URL` alone can leave it skipped. On Node.js 24+, run this in a trusted checkout with local fixtures and no production credentials.

```sh
npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test
```

Use the variable name the suite actually reads. Check the runner's counts and confirm the intended test ran. [Try a two-worker queue](../examples/postgres-queue) to see why two correct final rows can still hide a blocked worker. [Keep a verified command](test-with-an-agent.md#keep-what-worked) with a pinned runner if the team wants it.

## Examples

```
# Node test suite
npx -y viberaven@2.0.2 pg -- npm test

# Apply committed migrations with the project's installed Prisma CLI.
# If the schema has directUrl, use the command under "Other database variables keep their values" instead.
npx -y viberaven@2.0.2 pg -- npx --no-install prisma migrate deploy

# Django: the test runner creates and drops its own test database
npx -y viberaven@2.0.2 pg -- python manage.py test

# Load a schema first, then run tests
npx -y viberaven@2.0.2 pg --sql supabase/schema.sql -- npm test

# Keep a server running and connect with any client
npx -y viberaven@2.0.2 pg
#   DATABASE_URL=postgresql://postgres@127.0.0.1:54321/postgres?sslmode=disable
psql "postgresql://postgres@127.0.0.1:54321/postgres?sslmode=disable"
```

In command mode it also sets `PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE` and `PGSSLMODE`.

### Other database variables keep their values

Only `DATABASE_URL`, the variables above and the names you pass with `--url-env` point at the temporary database. `DIRECT_URL`, `POSTGRES_URL` and similar names keep the value from your environment or `.env` file, which can be your real database. Prisma runs migrations over `directUrl`, so with `DIRECT_URL` on a real host, `prisma migrate deploy` changes that host. Before you run a command, check which names the schema, the code and the test setup read.

Version 2.0.2 does not accept `--url-env DIRECT_URL`. This command gives Prisma the temporary database under both names. It works in bash and PowerShell:

```sh
npx -y viberaven@2.0.2 pg -- node -e "process.env.DIRECT_URL=process.env.DATABASE_URL;require('child_process').execSync('npx --no-install prisma migrate deploy',{stdio:'inherit'})"
```

Prisma prints the host before it starts. It must be `127.0.0.1`.

### Run the PostgreSQL tests that Vitest skipped

Check which variable your tests read before they skip. If the suite waits for `TEST_DATABASE_URL`, a green `npm test` can mean none of your database assertions ran. With Node.js 24.12+ and permission to run the package and your project's tests, use this from a clean checkout.

```sh
npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test
```

VibeRaven gives the child process the same temporary URL in `DATABASE_URL` and `TEST_DATABASE_URL`. Use `--url-env DB_URL` instead if that is what the suite reads. This works in PowerShell without a shell assignment. Check that the named database tests actually ran. If the output includes a suggested script while tests are still skipped, resolve the skips before saving the command. Load any required schema and fixtures in the same invocation. Keep database safety checks in place.

Use synthetic data and a trusted machine. The local server accepts connections without a password. A project can still override these variables or use other services. Check test hooks and configuration before running it. Use a disposable native server if you already have one with the required version and extensions.

#### Can another connection claim a locked row?

In an isolated test project with `pg` and Vitest installed, save this as `row-lock.test.mjs`. Use a `test` script of `vitest run` and the command above. Both connections must share one empty test database.

```js
import { test, expect } from 'vitest';
import { createRequire } from 'node:module';
const { Client } = createRequire(import.meta.url)('pg');

test('a second worker can lock the row only after release', async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || url !== process.env.DATABASE_URL ||
      !/^postgresql:\/\/postgres@127\.0\.0\.1:\d+\/postgres\?sslmode=disable$/.test(url)) {
    throw Error('Expected a disposable VibeRaven test database');
  }
  const options = { connectionString: url, connectionTimeoutMillis: 3000, query_timeout: 5000 };
  const a = new Client(options);
  const b = new Client(options);
  try {
    await a.connect();
    await b.connect();
    await a.query('CREATE TABLE jobs (id int PRIMARY KEY)');
    await a.query('INSERT INTO jobs VALUES (1)');
    await a.query('BEGIN');
    await a.query('SELECT id FROM jobs WHERE id = 1 FOR UPDATE');
    const claim = 'SELECT id FROM jobs WHERE id = 1 FOR UPDATE NOWAIT';
    await expect(b.query(claim)).rejects.toMatchObject({ code: '55P03' });
    await a.query('ROLLBACK');
    expect((await b.query(claim)).rows).toEqual([{ id: 1 }]);
  } finally {
    await Promise.allSettled([a.end(), b.end()]);
  }
}, 20000);
```

Expect one passing test. The first attempt on connection B should return PostgreSQL error `55P03` immediately. The retry should return row 1. Remove `FOR UPDATE` from connection A's query and rerun. The rejection assertion must fail. Restore the lock and rerun to confirm the test passes. This checks one lock conflict. Replace the query with your own operation to test your application.

#### Keep the command in the project

If the team wants to keep the check, review `@viberaven/pg@0.2.3`, pin it as a dev dependency and commit the lockfile. For npm, `npm install --save-dev --save-exact --ignore-scripts @viberaven/pg@0.2.3` updates the manifest and lockfile. Add this entry to `scripts` only if the name is free.

```json
"test:db": "viberaven-pg --url-env TEST_DATABASE_URL -- npm test"
```

Use `npm run test:db` on the next change. Each invocation starts a fresh database. Test files in the same invocation share it, so isolate their tables or fixtures.

## Test pgvector and row-level security in a RAG app

[Run the workspace search example](../examples/workspace-search). Two workspaces search the same four documents. The closest match belongs to Orange. Blue should get document 101 and Orange should get 201. If both get 201, returning one result per request would look correct while serving the wrong document.

The example uses `CREATE EXTENSION vector` and checks the installed extension, vector dimensions and cosine distance. It opens two transactions under a restricted role and swaps workspaces for a second search. The fixture uses fixed vectors, so you can check retrieval without an embedding service.

## Supabase mode

Run your own supabase-js code and tests against real Postgres 18, with no Docker and no Supabase project.

```
npx -y viberaven@2.0.2 pg --supabase -- npm test
```

It loads a pinned Supabase platform stand-in with the `anon`, `authenticated` and `service_role` roles, the `auth` and `storage` schemas, `auth.uid()`, `auth.role()`, `auth.jwt()` and `auth.email()`, the `extensions` schema with `uuid-ossp` and `pgcrypto`, and the default grants. It applies `supabase/migrations` in name order and skips files outside the `<timestamp>_name.sql` convention.

Each file starts in its own transaction. Ordinary errors roll back the file and the report gives the SQLSTATE and line when available. If a mixed file hits an unavailable extension, the CLI retries one statement at a time with savepoints. Concurrent index operations run outside the transaction when necessary. Review **partly applied** files even when the command exits successfully. The report lists skipped statements and schema substitutions, including in quiet mode.

The bundled pgvector extension supports dimension checks and distance operators. Check `SELECT extversion FROM pg_extension WHERE extname = 'vector'` before relying on it. If a migration reports a compatibility substitution, inspect the result. A `real[]` stand-in lacks vector operators and dimension checks. The pg_cron stand-in records `cron.schedule` calls and never runs the jobs.

It serves a PostgREST-compatible API at `SUPABASE_URL/rest/v1` and sets these for your command:

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` and `DATABASE_URL`
- the same URL and anon key as `NEXT_PUBLIC_`, `VITE_` and `EXPO_PUBLIC_` variables, and `*_SUPABASE_PUBLISHABLE_KEY`

The child process gets these temporary settings. Verify that the client uses them before applying migrations or writing data. Hardcoded URLs or a test setup that overwrites the environment can still reach another database. The keys are the Supabase CLI's well-known local keys. To act as a signed-in user, sign a JWT with `SUPABASE_JWT_SECRET`, with `role: authenticated` and `sub` set to the user id.

Each request runs as the role in its JWT, with `request.jwt.claims` set, so row level security behaves as on Supabase. The service role bypasses it. The API and `DATABASE_URL` share one database.

```
# With migrations present, the adjacent seed.sql runs by default. To skip it, use
npx -y viberaven@2.0.2 pg --supabase --no-seed -- npm test

# Keep it running and print the URL and keys in .env form
npx -y viberaven@2.0.2 pg --supabase > .env.test
```

| Option | Default | |
|---|---|---|
| `--supabase` | off | Turn on Supabase mode |
| `--migrations <dir>` | `supabase/migrations` when it exists | Migrations folder |
| `--no-seed` | seed on | Do not load the `seed.sql` beside the migrations folder |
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

The local API does not run Supabase Auth, Storage, Realtime, Edge Functions or GraphQL. Their URLs return 501. The `auth` and `storage` tables exist for SQL tests. Check the migration report before relying on any extension.

### Did the right row change?

In the [poll example](../examples/poll-votes), a visitor can read two polls and vote in one. Both PATCH requests return 204 when the client asks for a minimal response. Reverse the update policy and the same two requests still return 204. The total goes up by one either way.

The test runs with `@viberaven/pg` and `--supabase`. It checks the starting rows, acts as `anon` and reads both polls again by ID. The open tally should move from 10 to 11. The closed tally should stay at 20. Try the reversed policy on the disposable example to check that the test fails. Use the full stack to check hosted identity or gateway behavior.

## Options

| Option | Default | |
|---|---|---|
| `-- <command>` | none | Run the command against the database, then stop |
| `--url-env <name>` | none | Also set this database URL variable for the child command. Repeatable. |
| `--no-report` | off | After a command, print no test summary or script suggestion |
| `--sql <file>` | none | Run a SQL file before starting. Repeatable. A failing file exits 1 with the SQLSTATE |
| `--port <n>` | a free port | Listen on this port. If it is taken, exit 2 and leave it alone |
| `--max-clients <n>` | 32 | Connections at once, up to 90. The next one gets `53300 too many clients` |
| `--quiet` | off | Print only `DATABASE_URL`, or nothing in command mode |

Exit codes: your command's code in command mode; 1 for a failing `--sql` file; 2 for a usage error, a taken port or Node older than 24. A failing migration does not change the exit code.

On Windows x64 with Node.js 24.12.0 and `@viberaven/pg@0.2.3`, a failing multi-part SQL setup check after `--supabase` printed its SQLSTATE and then aborted with `0xC0000409` in our reproduction. The test command never started. Inspect the first SQL error and check the fixture before retrying. An abort alone does not identify its cause.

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
- `CREATE EXTENSION`: vector (pgvector), pgcrypto, uuid-ossp, pg_trgm, citext, hstore, ltree, btree_gin, btree_gist, fuzzystrmatch, unaccent, cube, earthdistance, intarray, tablefunc, moddatetime, isn, seg, lo.

Use a separate native test database for PostGIS, other unavailable extensions or persistence. The embedded database is for tests and local development. macOS was not covered by the original compatibility tests.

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
