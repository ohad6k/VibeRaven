# Changelog

All notable changes to VibeRaven are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.0.2] - 2026-12-19

`@viberaven/cli`, `@viberaven/mcp` and `viberaven` 2.0.2, with `@viberaven/pg` 0.2.3.

### Fixed: comparing versions with `run --app`

- `run --app --check` no longer reports `DIFFERENCE` on an unchanged app because each copy read its own clock. Before, a table with `created_at default now()`, or a response that returned the current time, differed by a few milliseconds in every step. A time that both copies wrote during the same step now counts as the same, in rows and in responses. So does the same whole-minute shift from that step, such as `now() + interval '7 days'`. These still count as changes: a time written in another step, a fixed date, a different shift, and any other changed field in the row. The terminal and `--json` (`normalizedRows`, `clockValues`) say when this matching was used.
- `run --app --check` no longer reports `DIFFERENCE` on an unchanged app because each copy generated its own random ids. Before, a table with `id uuid default gen_random_uuid()`, or an app that calls `crypto.randomUUID()`, paired no new rows between the copies. A UUID that only one copy produced is now numbered in the order it first appeared (starting rows, then each step's response and rows), in keys, references, response bodies and redirects. These still count as changes: a reference to another row, such as an order attached to the wrong user, a different number of new ids, and any UUID written in either version's source, so a changed constant id is caught. `--json` reports `idValues`.
- `run --app` compares a table with no primary key, such as a join table, as a multiset of rows instead of stopping. An edited row shows as one deleted and one inserted. A merge that touches such a table is refused and asks for a primary key.
- `run --app` prints `1 file changed` and `1 HTTP step`.
- `run --app --check` no longer stops with `SQL rules differ` on Windows when the repository uses `core.autocrlf=true`, Git's default there. The base revision was read with CRLF line endings and the working tree with LF. Line endings alone are not a rule change.
- `run --app --check` matches clock values with the offset between processes measured. On Windows the app's clock ran 8 ms behind the checker's, and the database clock from 2 ms behind to 5 ms ahead, so under load an unchanged app could report `DIFFERENCE` (two of three runs of one test while the full test suite ran). Each window now has a 20 ms tolerance plus the database offset measured during the run, reported as `clockOffsetMs`. Responses are matched with the same final windows as rows.
- `run --app --check` no longer reports `DIFFERENCE` on an unchanged Next.js page in dev mode. React adds debug rows (async I/O timings such as `RSC stream`) to the page's server component payload, and how many it adds depends on timing, so every row after an extra one was numbered differently. Measured on an unchanged Next.js 15 app: 9 differences, all debug rows or shifted ids. Debug rows, the rows only they reach and the stream's push boundaries are now left out, and the other rows are numbered in order. The page's HTML and every model row are still compared, so a changed label or link is still `DIFFERENCE`. A payload that cannot be read is compared byte for byte, as before.

### Added

- With no `steps` in `viberaven.app.json`, `run --app --check` checks the GET routes it finds in the source instead of only `GET /`: literal Express-style routes (`app.get('/users')`), Next.js app router pages and `GET` route handlers, and pages router pages, up to 8. A route with a parameter is skipped. Each accepts any status below 500, since nothing says what it should return. Routes that write data are listed with a ready step to add, because a request body cannot be guessed. On two sample apps the first run went from `GET /` only (one answered 404) to checking `/users` and `/todos`.
- When `viberaven_violations` returns rows after a step, `run --app --check` reports `BLOCK` with the step and the rows (`blocked.violations`, and `baseViolations` or `forkViolations` on each step) instead of stopping with `RULE_CONFLICT`. A base version that breaks its own rule is `BASE_BLOCKED` with its rows.
- A concurrent step can send different requests with `"bodies"`, one per request, such as two users booking the last seat. They start in their listed order 20 ms apart in both versions and overlap in flight. If the same outcomes were won by a different request in each version, the result is `INCONCLUSIVE` with the reason, never `MATCH` or `DIFFERENCE`. This is one timing, not every timing: the terminal and `--json` (`timing`) say so, because a race this timing does not hit can still give `MATCH`. In a pilot, an unlocked check-then-write lost 3 of 3 trials with both requests at the same instant and 1 of 3 with them 20 ms apart in one run, none in another, and the check reported `MATCH` both times.
- `examples/booking-evidence`: a booking API with three invariants and six scenarios (no-op, an intended change, a race, a tenant leak, a fix, an untested route), the expected verdict written before each run, and the measured results.
- A `run --app` step can send identical requests at the same time with `"concurrent": 2` (2 to 8), and list the statuses it expects in any order, such as `"status": [201, 409]`. Statuses are compared as a set and bodies in a stable order, so both versions are judged on the same outcome whichever request finished first. A version that lets both through, `201+201`, is `BLOCK`. Concurrent steps cannot be used with `contains`, `within`, `compare` or `execution`.

### Changed

- The npm description says what the package does in the words agents search with: run a Supabase or PostgreSQL app locally without Docker and compare API responses and database writes before and after a change.
- A `run --app` step can expect a 4xx status, such as 409 for a repeated request. A version that accepts the duplicate is then `BLOCK`. A 5xx is still not accepted as an expectation.
- `pg -- <command>`, when its output is captured (an agent's shell, CI), ends with what the run proved: passed, failed and skipped tests from Vitest, Jest, `node --test`, Mocha or pytest, database URL names the project uses that the run did not set, and a `package.json` script that repeats the run. One `VIBERAVEN_PG_RESULT` JSON line carries the same facts. `--no-report` turns it off.
- `pg --supabase` loads the `seed.sql` beside the migrations folder after the migrations, as `supabase start` and `supabase db reset` do. `--no-seed` skips it, and a seed also passed with `--sql` runs once.

### Fixed

- `pg`: `prisma migrate dev` no longer stops the server. When Prisma dropped its shadow database with `FORCE`, a late request from the closed connection reached a retired backend, failed with `unknown backend`, and the migration hung. Late requests on a closed connection are now ignored, and other clients keep working.

## [2.0.1] - 2026-12-18

### Fixed: comparing versions with `run --app`

- `run --app --variants` compares versions whose migrations differ, such as a fix that adds a unique index. Each migration set gets its own database, and rows are compared table by table without sequence counters or indexes. A change to the SQL rule is still refused.
- `run --app --variants` and `run --app --check` report the rows each step inserted, updated or deleted, per table and in total, in JSON and in the terminal. Shared Express runs say that they do not sample them.
- A base version that fails its own declared step is reported as `BASE_BLOCKED` with that step, and the other versions are still compared with it. `INCONCLUSIVE` now only means the runs cannot be compared, and it says why.
- `run --app --check` compares a branch with different migrations by rows, so an added index no longer marks every step as changed.

### Changed

- Studio opens on the project scan and reviews findings with the agent you selected. Navigation, inline replays and the dock are simpler.
- When a hosted allowance runs out, the CLI and MCP say what to do next. Resume the same task after upgrading.
- `init --ci` pins the GitHub Action to its v2.0.0 commit, so new workflows run the 2.0 CLI.

### Fixed

- Two checks writing the same project at once no longer stop with "a link on the way does not resolve". A real dangling link, or a link out of the project, is still refused.
- On Windows, overlapping checks no longer fail while another check removes its staging folder.
- The hosted `check_supabase_migrations` tool runs the same SQL rules as this CLI and reports their version.
- A `using (true)` read policy on a table with no column or key that ties rows to a user, such as a product catalog, is now a warning that asks you to confirm the table is public on purpose. Per-user tables, write policies and tables with unknown columns stay high.

### Fixed: `run --app` on real projects

Tested on 15 popular public Next.js and Postgres repositories. 2.0.0 reached a verdict on none of them; this release reaches MATCH or DIFFERENCE on 9, and every other stop names its cause.

- `run --app` says up front that it needs Node 24, and when it stops it says why, with the app's last output.
- Finds migrations in more layouts (Prisma, Drizzle, Supabase, `db/migrations`, `src/server/db/migrations`), runs `CREATE INDEX CONCURRENTLY` migrations, and supports Supabase apps and Next.js 16 with Turbopack.
- App settings come from the repository's committed `.env.example` and an optional non-secret `env` in `viberaven.app.json`. Real `.env` files are still never copied, and every Postgres URL points at the local fork.
- Blocked network calls fail the way an offline network does, so apps that handle network errors keep running. Nothing leaves your machine.
- The local database accepts 32 connections (was 6), enough for job queues such as pg-boss, and says so when an app wants more.
- State capture handles generated and dropped columns, triggers, unique keys without a primary key, and partitioned tables. A migration that needs an extension the local engine lacks names that limit.
- pgvector works in the local engine: `create extension vector`, the vector types, distance operators and HNSW indexes. The CLI pins `@viberaven/pg` 0.2.2, which adds it. Sessions stays at 0.3.15.
- A probe follows the app's own redirects, such as `/` to `/login`, and compares every hop.
- Fewer false results: dev-only tokens are ignored, and an unchanged app whose output or startup data varies by itself is reported as INCONCLUSIVE, never as a DIFFERENCE.

## [2.0.0] - 2026-12-16

**Git for running software.** Fork your app together with its Postgres data, change the code, replay the same requests and rewind code and rows together, on your computer. No Docker, no cloud account. Start with `npx -y viberaven@2.0.0 run --app --example`. 1.22.1 was never published to npm; its fixes ship here.

### Preview: run, fork, replay and route

- Preview mixed-version routing for trusted CommonJS Express and Postgres apps. Each sequential request can run on a different version. `run --app --example` replays a recorded PERN experiment where both versions pass alone and 112 of 256 mixed routes fail. `run --app --routing report.json --prefer ... --past N` replans offline and returns the closest passing route, or BLOCK when no completion passes. Nothing is deployed and no traffic changes. Studio shows the example under Timeline, and MCP `viberaven_verify_compare` accepts `mode: "routing"`.
- Share SQL work across running Express versions in the `shared-express` preview, with full unshared controls. Check every subset of up to ten literal edits and report the smallest failing and largest passing groups.
- Accept PUT, PATCH and DELETE steps in `viberaven.app.json`.

- Preview project workflows with `run --plan`. The trusted project run now discovers fixed query batches, incident cases, generated column changes relative to HEAD and supported rename rehearsals.
- Integrate Splice, Replay and Reconcile. Review a rollback model, check a candidate bridge and request the missing evidence for a decision through the CLI or Studio. MCP now includes viberaven_reconcile.

- Reuse fixed-key PostgreSQL overwrites across divergent histories. Preserve the rule outcome and state at each step, even when the final rows match. The example compares the new execution plan with the previous one and independent controls.
- Scope response checks to a unique pair of literal `within` boundaries. The GitHub Action supports `fail-on: strict`.
- Accept Express 5 and Zod 4 as optional replay peers. Verify both peer generations in the packaged CI workflow.
- Share fixed SQL prefixes and identical continuations after state convergence. Compare every step with unshared controls using `run --example --benchmark`.
- Compare batches of trusted Node edits with verified database resets. Inspect both batch modes in Studio and MCP.
- Opt into private fork checkpoints before explicit fork, rewind and quit commands with `run --app --autosave`.

- Start two local Node or Next.js app branches with separate Postgres instances using `run --app`.
- Save working source and rows together, rewind, and test a file and row merge in a third process.
- Compare HTTP results and database changes with HEAD through CLI, Studio and MCP. Flag inconclusive repeatability controls.

- Add one project run across the CLI, Studio and MCP. Discover migration history and supported workflow adapters.
- Add local Git-backed data checkpoints, replay at a migration boundary and optional independent prefix verification.

### Studio

- Redesigned local Studio. A first visit starts with an explicit agent connection test and a one-click rollout example; returning visits open the current conversation with drafts kept.
- Findings, race, verify and agent actions are explicit panels with their own result views, and an example fix is rechecked in isolation.
- The project board can be viewed in 3D, race and rollback outcomes are illustrated on the booked seat, and every panel fits phones.

### Opt-in GitHub Actions gate

- Generate the workflow with `init --ci --gate`. Check the proposed merge against the target branch's SQL and RACE rules. Incomplete checks return a separate nonzero exit code.

### Git for running software (CLI preview)

- Branch, diff, restore and merge local Postgres data under one running app with `viberaven timeline`.
- Rehearse a merge with `preview`. Check database constraints and an optional SQL rule, then roll back. Export committed history privately with `save`.
- Run `viberaven timeline --example` to reproduce a checkout conflict between two different rows.

### Virtual users preview

- Save a supported checkout, SQL rule or migration check as a local .vr file. Inspect it without execution, reproduce in a clean folder, or compare a saved checkout with a new commit. Studio can save and open files. The MCP comparison tool can open a trusted file.

- Run `viberaven users --example` to replay eight overlapping checkout attempts and a controlled edit, or `viberaven users` on supported local projects.
- Use `verify --auto` for one trusted checkout revision. Studio and MCP now share the local execution paths and return scoped evidence.

### Filesystem compatibility

- Studio reports and RACE proof files can be created where hard links are unavailable. Exclusive creation preserves existing files. Incomplete owner records still block publication.

### Security

- MCP tools run only inside allowed folders: the workspace roots the MCP client shares, plus the folders listed in `VIBERAVEN_MCP_ALLOWED_ROOTS`. A tool's `cwd` and path arguments can no longer reach other folders through absolute paths, `../`, symlinks or Windows junctions (CWE-22, path traversal). Every earlier `@viberaven/mcp` release accepted any folder, as did the `viberaven mcp` server in every `@viberaven/cli` release up to 1.22.0. Reported privately by a security researcher.
- The CLI refuses to write `.viberaven/` files, agent rules files and fixes through a link that leads out of the project, whether it runs directly or through MCP.

### Added

- `verify --checkout --base deployed --head fix-a,fix-b` shares database transitions between alternatives on the reviewed schema and reports a minimum set of recorded schedules that expose all failing candidates. `verify --example --fixes` shows why an edit can pass alone and fail alongside old code.
- `verify --example --benchmark` reproduces an extra customer with two bundled revisions of a Supabase Community checkout. `verify --checkout` tests committed revisions in a compatible project. Requires Node 24.12+. Customer search and creation are simulated. The example exits successfully when the expected failure reproduces.
- `init --github --runner` writes one GitHub Actions workflow, `.github/workflows/viberaven.yml`, that compares base and head data on each pull request and keeps one updated comment. It needs no GitHub App, secret or VibeRaven account. Preview it with `--dry-run`.
- `verify --base --head` has a built-in Stripe fake: a binding of kind `stripe` or a `{"$stripe": true}` argument, with per-method responses, deterministic ids and injected failures. Every call is recorded in `stripe-fake.calls` and compared like a table, so a head that calls `refunds.create` twice is a DIFFERENCE.
- `.viberaven/replay.json` can declare `scenarios`: events with payload overrides, explicit duplicates, one-time checkouts, and SQL or app-function steps between events. Each scenario is compared with its baseline and reported as BREAK, OK or UNCLEAR. Example app: `examples/money-paths`.
- When replay needs seed data, `check --replay` prints the replay.json path and a template with the tables and keys the handler looked up and did not find.

### Fixed


- `race --auto` also runs functions only the service role may call, as that role, and runs functions over money, stock, capacity, credits, quotas or bookings first and admin tools last. Functions the diff touches run before those: against `--base <ref>`, or uncommitted changes by default. It prints the plan before any check runs, takes `--scope <glob|function>` and `--budget <seconds>` (default 600), and says why when no check could run.
- `race --real` reads application source before tests, so a large test tree no longer uses up the inventory before the modules a handler imports, and it follows a relative tsconfig `extends` for path aliases. On a 3,600-file Next.js app, 6 handlers now reach execution instead of 0.
- `race --deep` explores orders inside function bodies by their number of preemptions, fewest first. When it reaches its limit it reports the bound that finished (every order with at most N preemptions held) and what to try, instead of only "deep scheduling limit reached". A broken order found before the limit is reported as broken. The in-function search in plain `race` and `race --auto` uses the same order and states its bound.
- `race` labels a rule that breaks with one request finished before the other began as not a race, and a break only at repeatable read or serializable as such when read committed held. When the check read returned no rows, the fix hint suggests a unique index, an exclusion constraint or an advisory lock instead of `SELECT ... FOR UPDATE`.
- `race` applies a Supabase migration that fails only on an extension unavailable offline one statement at a time, as `check` does. Skipped statements are listed with file and line, and the schema is marked conditional. An explicit `--bootstrap` now runs after the Supabase prelude; `--no-supabase-prelude` opts out.
- `.viberaven/replay.json` can name the handlers to replay as `"handlers": [{ "path", "httpPath", "framework" }]`, and a Hono module can export its app as `app`.
- A failed replay control names the app file and line it failed at, with the stack under `VIBERAVEN_REPLAY_DEBUG=1`. A route that only verifies and dispatches has its event cases read from the app modules it imports.
- `check --replay` works from a plain install: the replay database engine is a CLI dependency. Node built-ins with no outside effect (such as `node:async_hooks`) and local `.json` imports load as they are.
- `race` reads migrations laid out as one folder per migration with a `migration.sql` file (Prisma, Drizzle 1.x), from `--migrations` or from `prisma/migrations` and `drizzle` when the project has no Supabase folder.
- A failed replay control now leaves untested cases unclear and prevents another handler's pass from making the report clear. Executed breaks still take precedence.
- Revision comparisons support project-root modules, per-revision TypeScript path aliases and local client factories or arguments in plain calls.
- Idle `pg` clients receive committed `LISTEN` notifications without sending another query.
- `pg --supabase` keeps usable statements in mixed migrations with unavailable extensions and runs concurrent indexes outside transactions. It reports skipped statements and schema-only vector and pg_cron substitutions as partial migrations.
- `viberaven verify` (Preview) now replays real migration chains. When a migration file fails as a whole, verify applies it again one statement at a time and skips the statements that fail, such as an extension the local engine lacks or an object made in the dashboard. The result lists every skipped statement per revision, and a missing recipe table or column names the statement that failed. Before, verify stopped at the first failing file, so most real apps never reached a comparison.
- `viberaven verify` (Preview) pins the clock and generated ids before the migrations run, so rows a migration seeds are the same in every run. The JSON result lists every differing step, not only the first.
- `viberaven verify` (Preview) reports DIFFERENCE when a database call fails on one revision only, for example a write the base refuses and the head saves. The failed call is in `failed`. Failures in the recipe or its bindings, and failures on both revisions, stay INCONCLUSIVE. A base/base or head/head control only asks whether two runs of one revision are identical, failed steps included.
- `viberaven verify` (Preview) signs the client in as the recipe user when the recipe role is `authenticated`: `auth.getUser`, `getSession` and `onAuthStateChange` return that user. `auth.users` has a row for it and for every user a seeded row points at, so the app's own inserts pass those foreign keys.
- `viberaven verify` (Preview) gives React to a plain-call recipe whose module imports react. Nothing is rendered.
- `viberaven verify` (Preview) shows the differing values of rows past the first twenty in a table, for tables up to 256 KB. Verdicts do not change.
- `viberaven check` finishes on a Supabase repo with migrations without a separate PGlite install. PGlite 0.5.8 is now a regular dependency of the CLI. The install hint appears only when PGlite really fails to load, and a replay that ran but could not settle the migrations says so instead of repeating the same command.
- `viberaven check --replay` reports incomplete with exit code 2 when no sequence reached OK or BREAK. Before, a replay where every sequence stayed unclear reported clear with exit code 0 and "No executed breaks".
- `viberaven check --replay` loads packages such as supabase-js, stripe and zod from the app's own `node_modules` first, then from the CLI. Any other package import gets a lazy stub that is recorded and only matters when the handler calls it. A sequence that calls a stub is UNCLEAR and names the module.
- `viberaven check` counts a hand-written HMAC over the raw body as Stripe signature verification when it compares with `timingSafeEqual` (also inside `signatures.some(...)`) or with `===` / `!==`.
- `viberaven check` identifies the provider by its signature header before it calls a webhook handler Stripe. A handler that reads another provider's signature header, such as `x-paystack-signature` or `verif-hash`, and no Stripe signature, is no longer reported as an unverified Stripe webhook.
- `viberaven check` accepts a Content-Security-Policy set with `response.headers.set` in a middleware helper the handler returns, and reads matchers with escaped characters such as the Supabase SSR template.
- `viberaven check` finds `app/not-found.tsx` in repos with more than 1000 files.
- `viberaven check` treats a partial unique index on the provider reference column as durable dedup when the insert's fixed values match the index condition, for example `WHERE status = 'success' AND provider_reference IS NOT NULL`.
- `viberaven check` replays migrations that create `pg_cron`. The local Supabase setup now stands in for it with a `cron` schema, a `cron.job` table and `cron.schedule`, `cron.unschedule` and `cron.alter_job` that record jobs and never run them. Before, `CREATE EXTENSION pg_cron` in a first migration stopped the SQL replay for the whole project.
- `viberaven check` counts a route as a Stripe webhook only with Stripe evidence: a Stripe import, a stripe-signature header read, or a Stripe event type. An app's own invoice routes and an outgoing webhook catalog that lists `invoice.paid` are no longer reported as unverified Stripe webhooks.
- `viberaven check` follows middleware passed to `app.post` and `app.use` (Hono, Express), including a middleware factory such as Hono's `createMiddleware`, when it looks for Stripe signature verification.
- `viberaven changes` no longer reports the Supabase Data API grants change for tables the migrations revoke from anon and authenticated, or grant to service_role only, or tables outside the public schema.
- `viberaven check` no longer lists migration files named after a service account, OpenPGP or git-crypt encrypted files, or an env file holding only the Supabase CLI's local default keys on a localhost URL as private credential files.
- `viberaven check` replays migrations with verify's statement-by-statement fallback. When a file fails as a whole, it applies again one statement at a time, and the statements that fail, such as an extension the local engine lacks, are skipped and listed with file, line and reason in `sqlRuntime[].skipped`. The summary gives the count. A finding on a table or function a skipped statement names stays needs_runtime_check, and a skipped statement that changes privileges broadly or runs dynamic SQL keeps the whole project open and is named in the reason. Before, one unavailable extension stopped the SQL replay for the whole project.
- `viberaven check` proves server fields on migrations with the same fallback. A statement a migration ran inside its own `BEGIN` before a failing one is no longer lost, and a function body with a numbered dollar tag such as `$fn1$` is no longer split into failing pieces that left the finding UNPROVEN.
- `viberaven check --replay` loads the schema with the same fallback, so one failing statement no longer drops its whole file. The result counts the skipped statements, and a sequence that touches a table a skipped statement names is UNCLEAR with the file and line.
- `viberaven verify` (Preview) keeps the rest of a migration file when a statement has a syntax error, for example a psql meta-command. Before, the error aborted the file's transaction and its applied statements were rolled back. A statement that cannot run inside a transaction, such as `CREATE INDEX CONCURRENTLY`, now runs on its own instead of being skipped.
- `viberaven check` replays only a project's migration chain when `supabase/migrations` exists: the files directly inside that folder plus `supabase/seed.sql`. Declarative schemas, scripts, docs, rollback scripts and moved or nested migrations are listed in `sqlRuntime[].notApplied` and never applied. Before, they ran after the migrations, so a rollback script or an ops script could change the result. `viberaven check --replay` leaves nested migration folders and ORM SQL out of the schema load the same way.
- `viberaven check` reports an INSERT policy with `WITH CHECK (true)` for signed-in users as a warning, not critical, when the table has no user, company or tenant column and no read policy for those users. It has its own title, "Any signed-in user can append rows to this table", and the message says what such a caller can do: append made-up rows that a service-role reader may trust. A table with an account key, a read policy for the same users, or an anonymous insert policy stays critical.

### Changed

- The CLI pins `@viberaven/pg` 0.2.1. It adds `applyMigrations(run, dir, { statements: true })`, which verify uses, and `applyStatementsWith` in `@viberaven/pg/supabase/split.mjs`, which check and replay share with it. `viberaven pg` applies migrations as before. Sessions stays at 0.3.15.
- Express 5 and Zod 4 are accepted as optional replay peers next to Express 4 and Zod 3.

## [1.22.0] - 2026-12-14

### Added

- `viberaven pg --supabase` runs a local Supabase-compatible API on real PostgreSQL 18, with no Docker. It applies `supabase/migrations` and names each failing file with its line and SQLSTATE. It sets `SUPABASE_URL`, the anon and service-role keys and `DATABASE_URL` for the command. Requests run as the JWT role, so row level security behaves as on Supabase. PostgREST features it does not implement answer 501 and name the feature. Auth, Storage, Realtime and Edge Functions do not run.
- `viberaven verify --base <ref> --head <ref> --recipe <file>` (Preview) runs one recipe on two revisions of a Supabase app. Each run gets a fresh PostgreSQL 18 with that revision's migrations and a local Supabase API. It runs three base/head comparisons plus base/base and head/head controls. MATCH exits 0. DIFFERENCE exits 1 and names the first step, tables, fields and changed JSON keys. INCONCLUSIVE exits 2 with the reason. A schema change alone never counts as a data difference. It needs Node 24, and react plus react-test-renderer when the recipe mounts a hook or component. It runs project code, so use it on a trusted repo. Project code may use the network. A MATCH covers only the recorded scenario.
- MCP tool `viberaven_verify_compare` (Preview) runs `verify --base --head --recipe --json` from a coding agent. MATCH and DIFFERENCE are normal results. INCONCLUSIVE comes back as a tool error with the reason and the next step. Git refs that start with a dash or name a range are refused.

### Changed

- The CLI and `@viberaven/pg` 0.2.0 pin `@viberaven/sessions` 0.3.15. It has the same engine as 0.3.14, published from the 1.22.0 release commit.

## [1.21.0] - 2026-12-07

### Added

- `viberaven verify` (Preview) records and replays a local app workflow and reports the first response or database change.
- `snapshot`, `fork` and `restore` stage disposable local PostgreSQL state for verification. Verify can run against a fork and report the restore result.
- Studio shows the latest local verify receipt and diff under More → Verify.
- `viberaven pg` starts real PostgreSQL 18 for tests and coding agents without Docker: `npx -y viberaven@2.0.0 pg -- npm test`. Each connection gets its own backend in one WebAssembly process, so pools, row locks, deadlocks and `SERIALIZABLE` behave as on a server. It listens on 127.0.0.1 on a free port, keeps data in memory and stops with the command. Also published alone as `@viberaven/pg` 0.1.0. The agent rules, the `viberaven` skill and a new `real-postgres` skill tell agents when to use it.

### Changed

- Local checks and Studio run locally by default. Outbound requests require an explicit grant. Studio uses system fonts.
- `connect --yes` grants the account connection request. `VIBERAVEN_CONNECT_WATCH=1` allows automatic migration re-checks on a paired runner.
- `VIBERAVEN_RACE_INSTALL_NODE=1` allows npm setup for Node. `VIBERAVEN_RACE_INSTALL_TOOLS=1` allows npm setup for race tools.
- `VIBERAVEN_PROOF_UPLOAD=1` or `--proof --yes` grants public proof upload. Generated agent rules use local race runs by default.
- MCP npm validation requires `allowNetwork: true`. MCP account checks saved sign-in state locally and uses `refresh: true` for a live lookup.
- Local MCP requires the matching installed CLI. The package pins it exactly.
- Starting a live check saves its scope locally. The live read requires approval.
- `init` creates or updates `CLAUDE.md` with an `@AGENTS.md` import. `doctor --agents` recognizes the import.

### Fixed

- Race resets user schemas such as `pgboss` and `pgmq` between orders.
- `race --real` explains when Docker cannot start.
- On Windows, `check` retries for about two seconds when another process briefly holds `.viberaven/source-check.json` open, instead of failing with EPERM.

## [1.20.2] - Release candidate

### Fixed

- Generated GitHub workflows use distinct empty npm user and global config files so the CLI install can run on GitHub-hosted runners.

## [1.20.1] - Release candidate

### Fixed

- The first `check --race` that needs extra engine packages installs them in the VibeRaven cache. The CLI shows setup progress and keeps the project files unchanged.

## [1.20.0] - Release candidate

- Run `viberaven init --github` to set up VibeRaven PR Check and add guidance to `AGENTS.md`. The GitHub workflow checks the exact commit at the head of each pull request by reading its source files.
- Source checks produce fewer false alarms for debug routes, Supabase access and storage rules, and Stripe webhooks. They use evidence from imports, access checks, and what the code reads or writes.
- Run `viberaven check --scene <file.scene.mjs> [path]` to test a route, job, or webhook with two or three actors and a local PostgreSQL database. `exactly_once` checks that an effect happens once, `no_lost_write` checks that acknowledged writes are kept, and `latest_wins` checks that an older event cannot overwrite a newer result. A failure must replay twice. If VibeRaven cannot reach a verdict, it explains why. See the scene guide in `race-explore/SCENE2.md`.

## [1.19.0] - 2026-11-30

### Added

- Run `npx -y viberaven@2.0.0 check --race` before shipping code that enforces a quota, invitation cap, or similar limit. It runs two requests against a local PostgreSQL database and reports a race only if the failing order reproduces twice. The result includes a replay command.
- Race checks can run supported Prisma, Drizzle, pg, postgres.js, and supabase-js code, including Supabase Edge Functions and SQL functions called through RPC. If a candidate cannot run, the result gives the reason. Follow the CLI's install prompt to add the optional local engine packages.
- Pass `--scene <file>` to give the race check test data and tell it which app code to call. VibeRaven still runs both requests and checks the outcome. See the [scene contract](https://unpkg.com/@viberaven/cli@1.19.0/race-explore/SCENE.md) shipped with the CLI.
- `viberaven init` adds instructions in `AGENTS.md` to run the check before launch or after a migration and read the task list. Use `init --dry-run` to preview the changes. A local text-mode `check` suggests `init` when it cannot find VibeRaven instructions.
- `viberaven check --source-only --json` scans repository files without starting a database or running app code. Add `--format sarif` instead of `--json` for SARIF 2.1.0 output.

### Fixed

- Race checks use the latest migration definition of each PostgreSQL function signature, so a definition replaced by a later migration stays out of the results.
- If a report write is interrupted, the next `check` recovers it. `report` and `--condense` return exit code 2 with a reason while a write is incomplete.
- On Windows, path-based checks recognize nested files, and a temporary folder already removed by another process no longer breaks report writing.

## [1.18.1] - 2026-11-29

### Fixed

- If a required check cannot finish, `viberaven check` returns `incomplete` with the reason and exit code 2.
- If the report writer is interrupted mid-write, the next check recovers the report before it starts a new one.
- If npm stops with `EBADDEVENGINES` in a repository that requires pnpm, run `npx -y viberaven@1.18.1 check /path/to/repo` from a neutral directory.

## [1.18.0] - 2026-11-29

### Added

- A bug the check finds is only useful if you can close it without breaking your app. `viberaven check --fix` writes a migration for a column a signed-in user can set on their own row, and for a policy that lets one user reach another user's rows, and keeps it only if the same in-memory Postgres run shows the hole closed, the owner's own updates still working and `service_role` unaffected. `viberaven check --replay --fix` patches a Stripe handler that broke on a repeated or out-of-order event and replays the patched copy. `--dry-run` prints the migration without writing it.
- Not every open policy is a mistake: a public sign-up form is meant to accept anonymous inserts. `viberaven check` now reads your own code (who writes the column, what the forms and policies say, comments and names) and labels each proved finding BUG, BY_DESIGN or REVIEW, with the file and line behind the label. A fix is offered only for BUG. A REVIEW or BY_DESIGN finding keeps the proof and asks you to confirm the intent.
- `viberaven prove --claim '<json>'` runs one claim about your policies, such as "user B cannot read user A's orders", in the in-memory Postgres and answers with the statement and its result. `viberaven prove` runs the cross-owner proof on every table with owner-based policies.
- Your migrations can say one thing and your database another. `viberaven check --db <postgres-url>` (or `VIBERAVEN_DB_URL`) reads table, policy and grant metadata from the database in a read-only transaction, never row data, saves it to `.viberaven/schema-snapshot.sql`, runs the usual checks on it and lists what differs from the migrations.
- Nine new Supabase checks for what the first release of `check` skipped: a public Storage bucket holding private files, a Storage policy that ignores the object path, a `SECURITY DEFINER` function without a pinned `search_path`, a server-only function callable by clients, an Edge Function with JWT verification off, an Edge Function that writes with the service role and checks no caller, and production Auth settings that skip email confirmation, allow a localhost URL or keep the default password length.
- Two new Stripe webhook checks: a handler that returns success after its own processing failed, so Stripe never retries, and one that writes subscription state from the event without checking its age or asking Stripe for the current state.

### Changed

- `viberaven check` skips the Supabase RLS, pooler and Data API checks when no Supabase integration appears in the repository, and says so, instead of reporting them against a database the app does not use.
- Source reading on large repositories is batched by file size. Output is unchanged on the repositories we compared it on.
- The server-field proof starts with the scan instead of after it, so a repository with a column the server should own no longer waits an extra second for it.

### Fixed

- A Stripe webhook that verifies the signature through a delegated route, a workspace package, Remix, Nest or a re-exported `POST` was reported as unverified, and a billing plugin registered on the server was reported as having no webhook.
- An example-env check no longer reports names that are documented in a setup README or a tracked defaults file, and no longer counts test and config files as code that reads them.
- A `findMany` inside a comment was reported as an unbounded query. A debug-route finding no longer fires when the secret is only used as a signing key. A Content-Security-Policy set through a known config wrapper is recognized. A database URL configured in Prisma, Cloudflare D1 or Auth.js template files is recognized.
- On 20 large public apps, the false alarms from five rules (RLS disabled, pooler port, unverified webhook, Data API grant without RLS, missing auth secret) went from 31 to 1.

## [1.17.0] - 2026-11-28

### Added

- A signed-in user can sometimes change a column your server is meant to own, such as `plan` or `role`, and nothing in the code shows it. `viberaven check` now proves this in an in-memory Postgres built from your migrations: it runs the update as a signed-in user, prints the statement and result, and drops findings Postgres refuses. Each finding also lists where the code writes that column.
- A Stripe webhook that works once can break when Stripe sends the same event twice or out of order: a cancelled subscription comes back, a receipt goes out twice, a payout is written twice. `viberaven check --replay` runs your webhook handlers against duplicate and out-of-order test events in a local sandbox with the network closed, and reports the sequences that changed state or repeated a side effect. When an event never reaches a database write or side effect, the result is marked unclear with a reason instead of passing.

### Changed

- `viberaven check` runs about twice as fast on larger repositories: a median of 2.9 seconds became 1.5 seconds on 100 repositories, with the same findings. A repository with a column the server should own spends about another second on the new proof.

### Fixed

- A Stripe webhook that verifies the signature in a helper in your own code was reported as having no verification.
- A server-field finding was reported when a trigger put the old value back after an update. It now counts only when the new value stays in the row.

## [1.16.0] - 2026-11-27

### Added

- Webhooks can leave billing state out of date in Supabase Edge Functions and their helpers, send duplicate emails or notifications on redelivery, or fail to record a paid action when a database trigger breaks. `viberaven check` now catches these paths.

## [1.15.0] - 2026-11-27

### Added

- Payment webhook events can change billing state out of order or apply the same change twice. `viberaven check` now flags both cases and shows how to fix them.

## [1.14.1] - 2026-11-27

### Security

- `race --proof` limits GitHub OIDC tokens and repository keys to the VibeRaven origin and loopback test endpoints, and documents the fields it uploads.

## [1.14.0] - 2026-11-25

### Fixed

- Supabase projects that use `config.jsonc` now get the same migration checks as TOML projects. The CLI and hosted MCP use JSONC when both files exist.

### Added

- After a clean check or a verified fix, the CLI can offer to save the rule as a PR check or agent reminder. Review the offer before adding it to your repo.
- AI SDK agents can call VibeRaven migration checks and look up provider guidance through `@viberaven/ai-sdk@0.1.0`.

## [1.13.0] - Release candidate

- `race` checks the order of SQL inside functions and triggers. If it runs out of time without a verdict, it exits 2.
- `race --auto` can fill gaps in local migrations using other schema files and generated types. It reports which findings depend on that reconstruction and tries sample data that meets the app's access checks.
- `init --ci` installs an advisory check for Supabase migration pull requests. For supported counter changes, it can run a race without a spec and update one PR comment.

## [1.12.1] - Release candidate

- Generated race checks run locally by default and print a PR-ready result. Add `--proof` to upload a hosted Proof Record.
- If app migrations are missing, the retry command keeps your app spec, bootstrap file and migration path.

## [1.12.0] - Release candidate

### Added

- Windows first-run and replay commands support paths across drives. Init preserves existing UTF-8 BOMs and line endings.
- Check, race, connect and init provide structured command receipts with one next step. An empty project exits 2 and points to the app folder.
- Offline migration recovery records reconstructed or omitted SQL. Conditional results stay local. The CLI pins `@viberaven/sessions@0.3.0`.
- Real-handler checks use installed application dependencies, local provider recordings and event-linked seed data.

- Run two simulated signups against your Supabase migrations or declarative schema offline. The local database supplies auth, storage, common extensions and roles without a bootstrap file.
- `init` puts the pinned database race check first in agent instructions. A passing local race prints a result line for the PR. JSON includes the line and the next step.
- `race` automatically loads a root `viberaven.bootstrap.sql`. An explicit bootstrap takes precedence. UTF-8 BOMs are accepted in SQL and specs, and missing migrations report the searched paths and the folder override.
- Use `race --load-only` to check migration compatibility. The offline database includes Auth identities and sessions, Realtime database objects and seven additional bundled extensions. The report lists any omitted offline service extension declarations. Runs with omissions are ineligible for proof uploads.
- Run `viberaven race --real` to check how your webhook handlers store events delivered out of order or retried. Supported handlers run against disposable databases. The report identifies unchecked handlers and gives a replay ID for a broken order.
- Generate a pull-request workflow with `viberaven init --ci`. The Action checks changed Supabase migrations and updates the same PR comment when the result changes.
- Prepare a proof upload offline. Proof Records can show which committed outcomes the server independently replayed and which results are self-reported.

## [1.11.0] - Unreleased

### Added

- `viberaven race --deep` runs locally without sign-in or usage limits. The exit code reports the verdict: 0 holds, 1 broken, 2 incomplete.
- `viberaven race --deep` explores in-function PostgreSQL scheduling with two to four requests. Catalog footprints for triggers, row-level security, foreign keys and upserts let it prune certified independent orders. The CLI reports the total orders covered or a shortest broken order. `--json --proof` adds the uploaded proof receipt to the JSON result.
- `@viberaven/sessions@0.2.0` adds hash-verified, opt-in in-function runtimes while retaining the L4 runtime for plain `race`.
- The whole-app race finder (R1, #433) finds and ranks competing writes, builds runnable PostgreSQL rules for supported patterns, and reports candidates it cannot run.
- A completed `viberaven race` offers `viberaven connect`. Use `--quiet` to omit the hint or `--json` to read it in `next`.
- Opt in with `viberaven race --proof` to upload a full race verdict. Holding runs write a token-free `PROOF.md` at the repository root after upload. If `PROOF.md` was edited, the CLI writes `PROOF.vr.md`. The terminal and Markdown comment provide the PR description line `Proven by VibeRaven, every order holds: <record URL>` for exhausted deep proofs. Where the service supports claiming from a PR, it requires GitHub push access to the repository. Broken runs and single-order replays stay local.
- `viberaven connect` prints a browser approval link and code for the user, then links the current GitHub repository to their VibeRaven account. Use `--no-wait` to relay the code and resume afterward. Automatic race re-checks on migration changes require a paired runner and Pro.

### Fixed

- Race installs its Sessions runtime with npm's optional dependencies omitted. On older supported Node versions, it can restart under Node 24. Set `VIBERAVEN_RACE_NO_NODE_BOOTSTRAP=1` to use the printed command instead.
- `init` adds a `setup` script that runs `npx -y viberaven@2.0.0 handoff` in projects without a local CLI dependency.

## [1.10.0] - 2026-11-16

### Added

- Preview `viberaven race`: writes specs for supported count-limit triggers or reads an explicit two-user spec, runs every bounded statement issue order on PostgreSQL 18.6, reports broken invariants and replays a pinned prefix with protocol-byte comparison.
- Independent `@viberaven/sessions@0.1.0` engine package, with Node 24+ and Chrome Worker JSPI support, hashed replaceable runtime assets and retained upstream notices.
- A small synthetic capacity-race example with expected output, replay and fix instructions, methods and explicit coverage limits.
- Contributor and security reporting guidance, a code of conduct, and issue and pull request templates.

### Changed

- Clearer GitHub and npm introductions, package metadata, host requirements and agent setup instructions.
- CLI, MCP and shim version alignment at 1.10.0, with maintained docs, skills, agent manifests and staged site pins aligned for this release. Sessions has its own 0.1.0 version.
- Sessions is an optional CLI dependency: the free `check` keeps Node 20+ support and its existing behavior. Missing or unsupported race runtimes report an error.


## [1.9.0] - 2026-11-10

### Added

- `viberaven handoff`: one link for what a coding agent needs from you.
  - **What it asks for:** keys in `.env.example` missing from `.env.local` (Supabase, Stripe, site URL), an auth redirect step when a callback route exists, and extra steps from an optional `handoff.json`.
  - **The page:** "Your agent is waiting for N things", with deep links to the right dashboard screen and format checks. It runs on 127.0.0.1 with a one-time token.
  - **Secrets:** values are written straight to `.env.local` and never pass through the chat or the logs.
  - **Waiting:** the command waits until the steps are done. `--status` lets an agent check later, and `--no-wait`, `--json` and `--timeout` are available.
  - **Lab result:** cold coding agents asked only to get a starter running called it 10/10 and handed the link to the user 8/10, with no secret leaks and about half the tokens of a plain README.
- `init` adds `"setup": "viberaven handoff"` to `package.json` when no `setup` script exists.

## [1.8.0] - 2026-11-09

### Added

- `live`: the first live check on a computer can run before sign-in.
  - **When:** the site flag `firstLiveBeforeSignIn` (https://viberaven.dev/flags.json) is on, no account is stored and this computer has not run one before.
  - **What runs:** the Supabase read on this computer with your own token, as before. It ends in `completed_unclaimed`, and `npx -y viberaven@2.0.0 login` is offered to keep checking.
  - **What it saves:** a timestamp-only marker (`first-live-used.json`) in the config folder, so the next live check uses the usual account flow.
  - **What it sends:** one path-only request to `/go/live-first`, which counts these checks.
  - **When it stays off:** a missing or unreachable flag, a signed-in user or an existing marker keep the previous flow unchanged.

## [1.7.11] - 2026-11-07

### Added

- On a Supabase app, `check` now opens with a `Next step:` line that tells the agent to offer the user the optional live check of their Supabase project (`npx -y viberaven@2.0.0 live start --provider supabase --project <project-ref>`), what it reads (RLS flags, policy presence and grants, not rows) and that the user signs in themselves.
- The agent section that `init` writes to AGENTS.md and CLAUDE.md now asks the agent to end its answer on a Supabase app with that same offer. It never starts the check or signs in for the user.
- In local tests with fresh agents, the offer reached the user in 9 of 16 runs (Codex 6/8, Claude Code 3/8), up from 0 of 16.

## [1.7.10] - 2026-11-07

### Fixed

- `live` Supabase checks now complete on a default hosted project. The read-only query endpoint runs under Supabase's 2-minute default statement timeout, and the old 60-second requirement made every check stop as `not_checked`.
- A table with RLS on and no policies is no longer reported as a problem. It denies every row to `anon` and `authenticated`, so only a granted table with RLS off is flagged.

## [1.7.9] - 2026-11-06

- `init` writes a shorter agent section to AGENTS.md and CLAUDE.md that asks the agent to run `npx -y viberaven@2.0.0 check` itself for Supabase access, migration, policy or webhook work, and to use the real output. In local tests with fresh agents, Codex and Claude Code each ran the check 8/8 times with the section (agents without it: 0/37), and 11/12 times in six real repositories that already had their own instructions, where the task asked the agent to read them. An older VibeRaven section is replaced in place; the user's own text is kept.
- `check` ends with a short "For agents" note: the report reads local repository evidence only, not live provider settings, and the agent should list expected allowed and denied cases per role. With it, Claude Code used the result correctly 7/8 times (4/8 before).
- The CLI no longer ships an unused copy of anime.js (115 KB of minified code no page loaded). Socket flagged it as minified code in the `viberaven` dependency tree.
- `init --proactive` opts the repository into provider-sensitive checks; `--dry-run` previews the generated instructions and optional reminder. `check --changed [--base <ref>] [--json]` checks affected provider areas with full repository context, reports unavailable evidence explicitly, and preserves full-scan artifacts.
- Both full and changed checks retain one grouped `needs_runtime_check` SQL follow-up, with ranked locations, nested details and replay evidence. Unresolved SQL is not a clean scoped verdict or a duplicate blocker.
- Provider guidance retains the November 3 Next.js security release (16.4.5 / 15.5.29) and uses installed or locked versions rather than declarations to assess patch status. Supabase CLI v3 guidance distinguishes the release, migration-guide update and default-install announcement; matchers point to removed config, implicit local targets and configuration precedence without assuming the installed CLI or authorizing hosted mutations.
- Installed agent instructions prefer local `changes` for provider CLI/SDK upgrades before general playbooks. Provider guidance is advisory; repository checks do not establish live provider or deployment state.
- Includes the provider coverage, SQL precision and runtime grouping improvements from PR #308.

## [1.7.8] - 2026-11-02

- `changes` and `check` cover five more dated provider changes, each with file and line: the Next.js October 14 security release (critical fixes in 16.4.1 and 15.5.28), Stripe API version Endive rejecting `payment_method_types` (stripe 23 pins it, and models still write `payment_method_types: ['card']`), OpenAI model shutdowns (2026-10-23, 2026-12-11, 2027-01-14), Lovable AI Gemini retirements, and Claude model retirements. Exact model IDs only: `gpt-4` never matches `gpt-4o`, and Bedrock or OpenRouter IDs are left alone. `changes` now reads every entry in the pack; the MCP tool still returns at most 8.
- The account step at the end of `.viberaven/agent-tasklist.md` is a command an agent can offer, not a link: `npx -y viberaven@2.0.0 login --json` opens a free account the person approves in their own browser (steps at viberaven.dev/auth.md), asked first. Agents never opened the old /go/ link. `check --json` adds the same command as `nextStep.signup`.
- The publishable key guide opens with what a pasted `sb_publishable_` key is: public by design, not a leak by itself (Bing shows agents searching literal keys).


## [1.7.7] - 2026-11-02

- Provenance: built and tested from commit `d4c95504f2a7b091218a92199f45cab695a5b6e0`. npm's `gitHead` for 1.7.7 shows `473932f4` because the tarballs were published from another folder; the published integrity of all three packages matches the clean build of `d4c95504`. Publishing now goes only through `scripts/publish-from-clean-clone.mjs`, which refuses that path.
- `check` prints each finding's `path:line` on its own line under the title, the way ESLint and tsc print it, and `check --format sarif` prints SARIF 2.1.0 (one rule per gap id with its guide and app test) for GitHub code scanning and editors.
- The homepage title and description say what VibeRaven is (an open-source CLI for Vercel + Supabase apps, and what it lists), and the service role key guide is titled the way people search for it.
- Each finding gets a test of the app's behavior after the fix, beside the rescan: `**Test the app:**` in `.viberaven/agent-tasklist.md`, `testTheApp` in `check --json`, and the end of `prompt --gap <id>` (15 finding ids).
- `prompt --gap <id>` prints the prompt in a coding-agent shell or when stdout is not a terminal, instead of copying it to the clipboard where the agent cannot read it.
- `provider_playbook` takes an optional `topic` and returns only the matching items: `{"provider":"supabase","topic":"pooler"}` is about 1.5k characters instead of 11k.
- viberaven.dev/auth.md describes how an agent opens a free account for the person (device code, approved in their browser); llms.txt links it.
- Every markdown answer the site serves to agents ends with a pointer to llms.txt and the repo check, offered as the user's choice.
- New page with original findings: what the check found in 25 public Supabase repos, and its hand-checked precision (viberaven.dev/supabase-repo-study-2026-11.md).

- Precision: four false positives found by hand in a 25-repo sample are gone. A file named `auth.js` is not Auth.js; React Native's `ios/.xcode.env` is not a credential file; the grants check orders migrations by timestamp only when both files carry one; a `security_invoker` view no longer needs its own grant, and an owner-rights view gets a view-specific fix. Critical findings judged correct went from 14 of 20 to 15 of 16.
- New checks: a debug or diagnostic API route that returns env or request internals (`public_debug_endpoint`), and a private key pasted into a tracked Markdown or docs file (`secret_in_docs`).
- In a coding-agent shell (Claude Code, Codex, Cursor, Gemini CLI), the bare `npx -y viberaven@2.0.0` runs `check` instead of starting the Studio server that never returns.
- init rules teach one phrase, "check this with viberaven", tell the agent to prefer the current CLI output and `.viberaven/` files over what it remembers, and look at the project before running the check.
- The npm pages for `@viberaven/cli` and `@viberaven/mcp` no longer pin 1.6.12; `check` comes first and `changes` is listed. `--agent-mode` from older releases still runs.
- The hosted `check_supabase_migrations` uses the same rules as the CLI again.

## [1.7.6] - 2026-11-01

- `check` prints `Guide: <url>` under each finding that has a published fix page, and `--json` adds `guide` (ten finding ids, each page live and naming its id).
- When provider changes are found and the project has no VibeRaven rules, `check` and `changes` offer init with what was found: "Found N provider changes in this repo. So your agent checks the next ones before each deploy: npx -y viberaven@2.0.0 init". `--json` agentSetup carries `reason: provider_changes_found`.
- `recent_provider_changes` answers with entries end with how to see which of them affect a repo (`npx -y viberaven@2.0.0 changes`).

## [1.7.5] - 2026-11-01

- `check` lists the provider changes that affect the repo (file:line and why), adds `providerChanges` to `--json`, and adds a table to the PR comment (`--markdown`); fix and official source stay in `viberaven changes`. Score and exit code are unchanged. Found by a rules lab: with init's rules an agent ran `check` in 2 of 3 tasks but got no blockers on a repo with a new table missing its grant and a Node 20 pin.
- CLI dead ends name the next command: an unknown command prints one line with the closest command instead of the whole help; `check <path>` on a missing folder exits 1 instead of reporting no blockers; `changes --path` says to pass the folder as an argument.
- `recent_provider_changes` with no match names the providers, the error-code retry and `npx -y viberaven@2.0.0 changes`.

## [1.7.4] - 2026-11-01

### `viberaven changes`

- New command: `viberaven changes [path] [--json] [--strict]` matches each dated provider change in the recent-changes pack against the repo and prints affected, review, not affected or not checked by repo, with file, line, fix and official source. It covers Supabase Data API grants for tables created since 2026-10-30, Supabase legacy anon and service_role key variables, Vercel Node 20 `engines.node` pins, Next.js `cacheComponents` route configs, Railway `railway.json` / `railway.toml`, Lovable projects and Clerk development keys in `.env.production`. File reads only, no network, no key values printed; tests and fixtures are not counted as evidence. Exit code 0 unless `--strict` finds an affected change.

### Public README contribution (PR #80)

- The GitHub and npm READMEs open with what `viberaven check` finds (tables without RLS, `using (true)` policies, service_role keys in client code, anon-callable security definer functions, the wrong pooler port, unverified Stripe webhooks) and add a gap table with the related Supabase Security Advisor lints, a real output example, when to use it and when not to, and how it compares with Supabase Security Advisor, OWASP ZAP, Semgrep, Snyk, CodeQL and Playwright.

## [1.7.3] - prepared locally, not published

- Scope Supabase checks to actual provider evidence. Missing SQL is informational `rls_not_checked`; real table-without-RLS remains a blocker. Session poolers on port 5432 are recognized.
- Preserve the Windows PowerShell UTF-8 BOM while adding the init script, existing scripts and customized Skills.
- Local MCP adds account and human-requested sign-in tools sharing the CLI credential store. Pro account output links to billing management; account reads create no checkout.
- Tasklists and hosted MCP results include a visible optional account continuation. CLI-origin visitors can sign in without a repository URL, and all six hosted tools have valid counted handoff routes. Local checking remains free without login.
- Account-linked work/live resumes expose an exact login fallback and retain the same task. Owner-led billing and live-step readiness guides distinguish fixtures from unobserved payment/provider acceptance.
- Integrates M1–M5 for a next-only candidate. No payment, deployment or provider completion is implied, and no comparative coding advantage is established.

## [1.7.2] - 2026-10-31

Published to `next` and moved to `latest` on 2026-10-31, for all three packages.

### Changed

- Device sign-in splits the public approval code from the private polling credential. `viberaven login` shows a short `user_code` (`XXXX-XXXX`) and opens an approval page at `https://viberaven.dev/connect?user_code=...`; only the CLI holds the polling credential. Sign-in from 1.7.1 does not work against the updated API, so update the CLI. Codes issued before the change stay valid for at most ten minutes. Existing sessions and local `check` and `init` need no login.
- The next step in `check --json` is now the plain link `https://viberaven.dev/go/cli/check`. The check still sends nothing anywhere.
- `missing_csp_header` reads `proxy.ts` as well as `next.config`, `middleware.ts` and `vercel.json`. A Report-Only header, the header name in a comment, or middleware that only covers `/api` no longer clears it.

### Added

- A catalog of dated provider changes, shared by the CLI and MCP. `viberaven provider <name> --recent` lists them for one provider, and the local and hosted MCP servers add a `recent_provider_changes` tool. The local MCP server now lists 27 tools.
- `secret_key_in_client_env` flags a server credential name under a browser prefix such as `NEXT_PUBLIC_` or `VITE_`, for example a Clerk secret key, a Polar access token or a Firebase private key. The value is never printed.
- After a Supabase RLS, grant or security definer finding, `check` prints an optional live catalog command (account required, the person approves in the browser). It prints an `init` hint when the repo has no VibeRaven Skill or rules.
- No production deployment of live checks or payments is claimed. Vercel live reads remain unsupported.

## [1.7.1] - 2026-10-29

Published to `next` on 2026-10-29 and moved to `latest` on 2026-10-30, for all three packages.

- `npx -y viberaven@2.0.0 init` installs the repository Skill for Codex at `.agents/skills/viberaven/SKILL.md` and for Claude Code at `.claude/skills/viberaven/SKILL.md`; `init --agents codex` installs the Codex one. A Skill someone else wrote at that path is left alone.
- The experimental RLS test no longer passes blind UPDATE, DELETE or reassignment probes merely because a SELECT policy hides another user's row (private PR #162).
- Local MCP prefers a matching installed CLI and reports execution failures separately from completed findings.
- This export preparation restores the synthetic Resend provider-boundary example from public PR #53 and production-context sample from #54 with contributor credit, and adds a dry-run-first sync guard that preserves public files. The runnable candidate starter is held from the export until its published package, wrapper, workflows and README are reconciled.
- No dependency upgrades, and no API deployment or migration is needed.

## [1.7.0] - 2026-10-28 (`next` only)

All three packages were published to `next`; `latest` remains 1.6.12. Recorded CLI/MCP tarball contents matched the reviewed integrity, while their registry `gitHead` provenance caveat remains unresolved for those immutable versions. This entry records package availability, not completed provider acceptance or stable promotion.

- Explicit `init --agents claude` also installs the project Skill; custom Skills remain preserved and dry-run stays read-only.
- Generated PR feedback and inert starter workflows use Node 24 and SHA-pinned Node 24 actions, with automatic package caching disabled and explicit ZIP artifacts. The PR check and trusted feedback workflows use an independent recheck; this does not update the published Marketplace Action.
- Adds bundled provider playbooks through `provider <name>` and `provider_playbook`, using one validated pack format with a Supabase example. Reading local guidance requires no account or provider access.
- Adds saved task contracts and `work start/resume/status`; optional account-linked execution retains the request through connection, quota and payment readiness. This path requires compatible API migrations and deployment; npm publication alone does not enable it.
- Adds free local `work prepare/verify/report` and local MCP equivalents: reviewed expectations and baseline tests, bounded Node/module/HTTP observations in Docker, current-source evidence and Markdown/JSON reports. Unsupported behavior remains not checked; no comparative quality advantage is established.
- Init now supplies a draft task-contract template and shared proof workflow while preserving custom files. Direct agent edits followed by local verification do not require account-linked `work resume`.
- Includes the experimental Supabase catalog-only live-read adapter and separate live-step ledger foundation. Live steps remain disabled by default, Vercel live reads remain blocked, and existing work allowances are unchanged. No live-provider or real-payment acceptance is claimed.
- Adds bounded OpenAI browser credential wiring detection; values are omitted and deployed exposure is not claimed. Local MCP retains structured CLI results despite npm diagnostics.
- Hosted changes prepared alongside the packages include recoverable MCP input errors, client attribution and task-oriented descriptions, plus the approved sign-in, apps and account design. They require their own deployment and are not installed by npm.
- `viberaven init` writes a short rule block (about 180 words) into AGENTS.md, CLAUDE.md, GEMINI.md and copilot-instructions.md, moves the full loop to `.viberaven/agent-rules.md`, and installs the Claude Code project skill at `.claude/skills/viberaven/SKILL.md`. A skill file someone else wrote at that path is left alone.
- `viberaven init` adds one package.json script, `viberaven:check` (`npx -y viberaven@2.0.0 check`), instead of `viberaven:gate`, `viberaven:verify` and `viberaven:strict`, which ran the older `--agent-mode`, `--verify` and `--strict` flows. Scripts an earlier init wrote are left as they are.
- The `viberaven` and `@viberaven/cli` npm descriptions and keywords name the same checks (adds `launch-checklist` and `vibe-coding`), as described by public PR #80.
- `viberaven check --json` adds `nextStep`: one link to viberaven.dev tagged `?src=cli&tool=check`, so a sign-up that follows can be attributed. The terminal verdict is unchanged, and check still sends nothing anywhere. The README's Try it links carry `?src=readme&tool=try_it`.

## [1.6.12] - 2026-10-15

- The preview is restarted, not only reloaded, when the dev script runs several processes (`concurrently`, `&`, `npm-run-all`) or uses `vite-node`, so a changed server is never left on its old code.
- Undo and putting a file back answer as soon as the files are back; the preview restarts after, instead of holding Undo until the app answers again.
- CLI, shim and MCP release pins are aligned to 1.6.12.

## [1.6.11] - 2026-10-15

- After a change, the preview runs the changed code. A dev command that does not reload by itself (`node server.js`, for example) is restarted after the agent's edits, after Undo and after putting a file back; before, it kept serving the code from before the change while "Page loads" passed. Next.js, Vite, nodemon, `--watch` and similar dev servers still only reload the page.
- `viberaven connect` marks a plan from Ask with • and a stopped run with ■, not ✗, which stays for a run that failed.
- CLI, shim and MCP release pins are aligned to 1.6.11.

## [1.6.10] - 2026-10-15

- Undo puts a file back byte for byte. In a repository checked out with `core.autocrlf` (common on Windows), a file the agent changed used to come back with LF line endings instead of its original CRLF. It now gets its exact earlier bytes, line endings and final newline included, and its diff shows only the lines the agent changed.
- CLI, shim and MCP release pins are aligned to 1.6.10.

## [1.6.9] - 2026-10-14

- `viberaven connect --session <id> --token <code>` links a project folder to its app on viberaven.dev. Copy the line from the app page; it works once, for 10 minutes. While that terminal stays open, checks requested on the site run on your computer and only the summary and finding titles are sent back. Ctrl+C or closing the window disconnects. The connection is opt-in. Local Studio and repository checks remain available without a VibeRaven account; coding agents and optional hosted checks use their own network services.
- Changes asked on viberaven.dev run through `connect` with your own coding agent (Claude Code, Codex or Gemini CLI), in Ask or Edit mode only, in the connected folder. The site shows the steps, the changed files, your app's checks and the running app, and Stop ends the run. A change also sends back the diff of the files it changed, so Review works on the site: secrets are redacted, env and key files are left out, and diffs are capped at 40 files of 20,000 characters each. Undo from the site restores only attributed Claude Code edits that have not changed again; other changes require manual review.
- Studio: All actions lists what runs now as rows and what is coming as a wall of provider logos and icons, with search and a filter by kind.
- Studio: the browser tab shows the same raven icon as viberaven.dev.
- Website changes require sign-in: Free includes two changes per account; Pro includes up to 300 changes per billing month, separate from the full-check allowance. Coding-agent access and usage come from your own provider account.
- CLI, shim and MCP release pins are aligned to 1.6.9.

## [1.6.8] - 2026-10-14

- Studio can start a supported app preview and run a requested code change through a connected coding CLI, then show project checks, the running result and a diff. Ask mode returns a plan without editing; Edit and Full use the corresponding CLI access mode.
- Claude Code runs record confirmed edits for attributed Undo. Changes that cannot be attributed or have changed again are left for manual review. Restores save backups. Shell-based edits and Codex/Gemini runs do not get automatic Undo in this release.
- Action workspace Git calls disable repo-configured helpers, and a failed starting-state check prevents the agent from running. A Stop button rerender issue found in the browser walkthrough was fixed.
- Dedicated provider setup actions remain labelled as planned demo scenes; they are not available auth, database, payment or deployment operations.
- The last full check is kept for the folder it ran on and opens again from the Launch step after a reload or a new Studio session, with when it ran and a note that later changes are not in it. It is stored next to the VibeRaven sign-in in the per-user config directory, never inside the repository, and a malformed file is ignored.
- Studio chrome is simpler: the VibeRaven raven and wordmark as on viberaven.dev, an Agents tab for the coding agents sheet, a plain close button on panels, two-line findings with one Fix action each, and one line for an agent that is already connected.
- "Database queries with no row limit" is a repository fix in the listed files instead of a Supabase dashboard step.
- CLI, shim and MCP release pins are aligned to 1.6.8.

## [1.6.7] - 2026-10-09

- Local Studio keeps manual Stripe handler and signature repairs reachable from Findings and Fix. Human consent remains separate from provider-dashboard work, and RLS confirmation warnings are preserved.
- Repository results and heuristic scores describe tested source evidence. The optional hosted review retains upload preview and confirmation; it does not verify live deployments or traffic capacity.
- Environment template filenames no longer cause filename-only credential blockers. Private-looking files and content-based credential checks remain.
- Next.js not-found file presence uses discovered paths beyond the sampled file contents. Deployed route behavior still requires separate verification.
- CLI, shim and MCP release pins are aligned to 1.6.7.

## [1.6.4] - 2026-10-05

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` release together as 1.6.4.
- Missing-RLS findings and audit summaries describe access as depending on table grants, instead of assuming an anonymous visitor can read and change every row. Detection, severity and default exit behavior are unchanged.
- The launch review guide explains default warning thresholds and `--strict=warning`. A reproducible eight-case RLS comparison includes pinned scanners, identical SQL fixtures and local PostgreSQL checks.

## [1.6.3] - 2026-10-04

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.3.
- The agent task list routes repo findings (open policies, grants, definer functions, service role keys, unsigned Stripe webhooks, env var drift) to repo-code tasks with the file, line and fix, and lists steps outside the repo (rotate a key, apply a migration live, set the webhook secret) as user steps.
- One verdict rule across `gate-result.json`, `actions.json`, `context-map.json` and the Studio. "No blockers in repo checks" replaces "Launch ready".
- After a fix, its outside-the-repo steps appear as `userFollowUps` in `check`, `check --json` and `--agent-mode`.
- Providers count only from repo evidence, not docs mentions; the summary shows "none found" for an area with nothing detected, and the launch playbook covers detected providers only.
- `.viberaven/gaps/` drops files for resolved findings, and gap JSON evidence includes the file and line.
- The README notes `npx.cmd` for Windows PowerShell when `npx` is blocked, and the npm descriptions name the Supabase RLS and security check.

## [1.6.2] - 2026-10-03

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.2.
- Open-policy findings (`rls_policy_allows_all_read`, `rls_policy_allows_all_write`) now say when the policy's name promises owners, admins or members but the SQL checks nobody, and when a policy names the service role, which bypasses row level security and never needs one.

## [1.6.1] - 2026-10-01

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.1.
- `viberaven --stack supabase,vercel,stripe` opens the Studio with those services already picked, on the Services sheet. The Open your app step is now this one command.

## [1.6.0] - 2026-10-01

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.0.
- `check --base <ref>` reports what a change did: findings it introduced, findings it fixed, and the ones that were already on the base. It compares against the merge base, as a pull request diff does, and reads the base from git's object store without a checkout, so hooks and filters never run and the working tree is not touched. When the same check fires on both sides, a newly named table counts as new: a second table without RLS shows up even if the base already had one. With `--base`, the exit code counts only blockers the change introduced.
- `check --markdown` prints a pull request comment: new blockers first, fixes next, earlier findings folded away, and the `fix` command for the first one.
- `init --github` writes `.github/workflows/viberaven.yml`. Every pull request gets one VibeRaven comment, updated on each push, and a job summary. It runs in the repository's own GitHub Actions, so private repositories work and the code is never uploaded. It is advice by default; blocking merges is one step to uncomment.

## [1.5.3] - 2026-09-29

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.5.3.
- `init` writes advice instead of gate rules. The VibeRaven block in AGENTS.md, CLAUDE.md, GEMINI.md, the Copilot instructions, the Cursor rules, `.viberaven/agent-context.md` and `.viberaven/mission-map.md` now says when a pass helps (AI-built apps on Vercel + Supabase, before launch or handoff, after a migration or policy change), that it is advice, not a gate, and that it is a repository check, not a live database test. Running `init` again replaces a 1.5.2 block in place and keeps your own notes outside the VibeRaven markers. `doctor --agents` flags a file that still has the 1.5.2 gate rules.
- The MCP server sends instructions with the same scope when a client connects, and its tool descriptions no longer call it a production gate. `viberaven_validate_npm_package` says exactly what it checks instead of "looks safe", and `viberaven_gate_result` says it runs a fresh scan.
- `rls_disabled` found in a repo migration is now a repo change that needs the user's yes, not a provider action. Enabling RLS without policies makes browser reads of those tables return no rows until policies exist, so the task says to ask the user first. After a yes, the heal writes one new migration that enables row level security on each table the migrations leave without it and adds no policies. It refuses, with the reason, when the latest migration touching a table turns RLS off on purpose, when the tables come from SQL outside a `migrations` folder, or when the migrations are not named with a 14-digit timestamp.
- `fix --gap <id> --dry-run` applied the fix. It now writes a plan and changes no project files.
- `missing_stripe_webhook` now fires only on the stripe package or code that uses Stripe, not on a `STRIPE_SECRET_KEY` line in `.env.example` or a doc.
- Printed verify commands use the `--verify --action <id>` flags instead of an unknown `verify` command, and the Studio's verify lane for a gap re-runs the check.
- Heal rollback instructions work as written, and two heals started in the same second no longer share a folder.

## [1.5.2] - 2026-09-28

- The MCP tool `viberaven_clean_plan` works again: the CLI routes `clean --plan`, and the tool writes and returns its cleanup plan. The plan deletes nothing.
- A new test calls every advertised MCP tool through the built CLI.
- CLI, MCP server, launcher and the MCP Registry entry are aligned at 1.5.2. No provider settings, authentication, billing or database schema changed.

## [1.5.1] - 2026-09-26

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` now ship together as 1.5.1.
- Experimental `viberaven rls-test` checks a declared permissions matrix locally with optional PGlite. Ambiguous results remain Unknown; local results do not prove production behavior. Worker startup failures and timeouts are reported without leaving the worker running.
- Stripe webhook checks more conservatively recognize signature verification in imported helpers. Environment-variable and database-pooler checks now require more specific repo evidence. These are static checks, not runtime verification.
- Studio full checks refresh the account plan. Credential retries and session-only sign-in preserve access when saving fails; sign-out remains effective in the current Studio when a saved token cannot be removed.

## [1.5.0] - 2026-09-24

### Security

Everyone on an earlier version should update.

- The local Studio no longer accepts requests from other websites. In 1.4.4, any web page open in your browser could send requests to the Studio and start a coding agent in full-access mode in your project. Now every request must use the Studio's own host and port, API calls and state-changing requests need a per-session token that only the Studio page has, state-changing requests must be JSON, and the page cannot be framed.
- Git runs hardened. A repo's own `.git/config` could make `viberaven check` and the Studio run commands (fsmonitor, hooks, clean and smudge filters, external diff and textconv drivers, gpg on signed commits). All git calls now switch these off, and working-tree commands are refused when the repo points its working tree at another folder.
- The Studio refuses to write to a repository the folder does not own, so a rollback can no longer move another repository's HEAD. When a git command is refused, the Studio shows the reason instead of an empty result.

### Added
- The Studio is rebuilt as one Stack screen: your readiness score, every provider as a graded card (Connect, Check live, See fixes), the blockers list, and the agent panel beside it. "Connect my app" sets up services with your coding agent.
- `Check live` runs a read-only verification through the provider's MCP server with your connected CLI and remembers the result per provider (`.viberaven/provider-verify.json`).
- MCP recipes for Cloudflare, Render, Neon and Railway, detected from the repo.
- A stop button for a running agent. Agent runs may take up to 10 minutes before they are stopped (was 2).
- Model pickers built from real ids: Codex from its own model cache, Claude from CLI aliases, Gemini 3 and 2.5.
- "Run full check" in the Studio: the hosted VibeRaven check, after you sign in with a device code. The Studio shows the exact redacted request before you confirm it, and sends only the folder name, not the folder path.
- Supabase checks read each table and policy: row level security per table, policies whose condition is a bare `true` for anon, authenticated or public (critical for writes), grants to anon or authenticated on a table without RLS, security definer functions the Data API roles can still execute, and service role or `sb_secret_` keys under a client env prefix or in client code. Each finding shows its file and line, and the fix where there is one.

### Changed
- Access modes now change the real command: Claude `--permission-mode plan|acceptEdits` or `--dangerously-skip-permissions`; Gemini `--approval-mode auto_edit|yolo`; Codex sandbox `read-only|workspace-write|danger-full-access` with `--ask-for-approval never`. Before, Claude's Ask and Approve ran the same command, and so did Gemini's Approve and Full.
- "MCP connected" is now "MCP configured": it means an entry exists in a config file, nothing more.
- `@viberaven/mcp` 1.5.0 runs exactly `@viberaven/cli` 1.5.0 instead of whatever version npx resolves. Of the npm settings in its own environment, it passes on only registry, proxy, TLS and auth settings.
- The CLI package is smaller: about 6.9 MB instead of 15.0 MB to download.

### Fixed
- `viberaven check` no longer reports "No RLS policy proof" or a pooler warning on projects that do not use a database.
- A second `check` run no longer adds a false `auth_secret_missing` blocker from reading VibeRaven's own `.viberaven` output.
- The Studio's own `.viberaven` folder no longer counts as uncommitted changes, so it no longer blocks a rollback.
- Chat no longer spawns a CLI that is not installed and no longer shows a raw shell error as the agent's answer.
- Codex chats failed on current Codex versions because of the removed `on-failure` approval value.
- Probe output no longer includes the account email, org id or the home directory path.

### Removed
- The previous card-table cockpit and its inlined client.

## [1.4.4] - 2026-07-26

### Fixed
- The **"Connect your environment"** panel no longer reports a provider as "Connected" when that provider isn't in your project. It was reading your global MCP config (`~/.codex/config.toml`), so a repo with no Vercel, Stripe or GitHub still showed those slots as connected while the provider card beside them correctly said "not in this project." Project membership now decides.
- Clicking a provider that isn't in your project opens the "help me add it" mission instead of an MCP connect that couldn't do anything.

### Changed
- The Studio header now shows the **score**, the same 0 to 100 number `viberaven check` prints, next to the provider card grade, and both carry their scale. Before this the header showed an unlabelled "GRADE" on a 0 to 10 scale while the terminal printed a 0 to 100 score, so one repo could read 0.0 in the Studio and 65 in the terminal with nothing explaining the difference.

## [1.4.3] - 2026-07-07

### Added
- **Locked provider cards.** A provider that isn't in your project now renders as a locked card, its logo dimmed behind a gold lock seal, instead of a blank back, so you can see which provider it is and that it unlocks by adding it.
- **Sealed pack reveal.** Provider cards in the opening pack stay sealed until you flip them, then reveal the provider's foil face.

### Changed
- The Studio now reports a provider that isn't in your repo as **"Not detected"** instead of falsely showing "repo evidence found."
- The start-here call-to-action uses a more readable typeface.
- **PostHog** now always points to dashboard-ingestion proof: analytics ingestion can't be verified from repo code, so it's flagged for the provider dashboard.

### Fixed
- Provider detection no longer false-positives: Clerk on any `middleware.ts`, Resend on the word "email", Stripe on "webhook", or GitHub on a README no longer count as evidence of a provider.
- Locked cards now include the remove control when placed on the table.

## [1.4.2] - 2026-07-06

### Changed
- Pack-opening polish.

---

Releases before this changelog predate it; see the Git history and release tags for details.
