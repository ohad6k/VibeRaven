---
name: postgres-test-without-docker
description: "Run Postgres tests without Docker or a local server: an embedded PostgreSQL 18 for one test run on Node.js 24+. Use when integration tests fail or are skipped because DATABASE_URL or TEST_DATABASE_URL is missing, when Docker or Testcontainers is unavailable, or to test concurrent writes, row locks, and Supabase REST and RLS with migrations and seed data."
---

# Run Postgres tests without Docker

Start by reading the project's test command, setup and database variable names. Prefer the team's working local test setup. If an isolated database is missing, VibeRaven can provide a temporary PostgreSQL 18 backend per connection on loopback without Docker. The database lives in memory. The command still runs with the user's operating system permissions.

Check for a trusted checkout, local fixtures, hard-coded endpoints and any external effects. Never copy credentials or a generated URL to project files. The commands below download a pinned version of the open-source VibeRaven package from npm. Get permission before the first run and before changing the project. Stop if production credentials or live integrations would be used.

## Choose one command

- Existing `DATABASE_URL` tests can use `npx -y viberaven@2.0.2 pg -- npm test`.
- If tests were skipped because they read `TEST_DATABASE_URL`, use `npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test`. Replace the variable name with the one the suite reads, such as `QUEUE_TEST_DATABASE_URL`. This works without a shell-specific assignment.
- **Other variables keep their values.** Only `DATABASE_URL`, the PostgreSQL client variables such as `PGHOST`, and the names you pass are replaced. `DIRECT_URL`, `POSTGRES_URL`, `SUPABASE_DB_URL` and, without `--supabase`, `SUPABASE_URL` can still point at production. Search the code and the example env files for the names the project reads. Repeat `--url-env` for each name that ends in `DATABASE_URL`, `DB_URL`, `PG_URL` or `POSTGRES_URL`. It refuses other names, such as `DIRECT_URL`. For those, start the tests from a small script that copies the value first: `process.env.DIRECT_URL = process.env.DATABASE_URL`. Stop if you cannot tell which database a test would reach.
- Supabase REST and RLS tests can use `npx -y viberaven@2.0.2 pg --supabase -- npm test`. Inspect migrations and seed SQL first. The seed next to the migrations directory runs automatically if present. Use `--no-seed` to skip automatic loading. A failed or partial migration can still leave the command running. Check required tables, policies and fixtures. Auth, Storage, Realtime and Edge Functions need a full stack. [Test which row changed](https://github.com/ohad6k/VibeRaven/tree/main/examples/poll-votes) when two requests both return 204. Read the saved values by ID as the intended role.
- Use `--sql <file>` for a reviewed setup file. A SQLSTATE before the suite starts is a setup failure. Report it separately from failed assertions. Some failing setup scripts on Windows with Node.js 24.12.0 also produced a runtime abort. Treat the test as unexecuted in that case.

## Report evidence

Report what ran and what was skipped. For concurrent workers, check whether B committed before A released the first job. For booking tests, count the confirmations and the saved rows. For policies, test an allowed read and a denied read. One passing order cannot rule out other races. Use native PostgreSQL for exact server versions, deployment settings, unsupported extensions or performance tests.

When a check helps, offer to keep the existing `npm test` and add an optional `test:db` script using pinned `@viberaven/pg@0.2.3` and its `viberaven-pg` binary. Only apply the change with permission and verify it. Leave shared agent instructions alone unless explicitly requested.

[Examples and limits](https://github.com/ohad6k/VibeRaven/blob/main/docs/pg.md)
