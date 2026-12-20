# Who gets the last seat?

Two teammates accept different invitations while only one seat is free. A retry arrives. Which memberships should exist, and can another team see or add one?

This small PostgreSQL integration test for Node uses three connections and row-level security. The business code in [seats.cjs](seats.cjs) depends only on a client with a `query` method. [VibeRaven](https://github.com/ohad6k/VibeRaven) runs PostgreSQL in memory for the test. The fixture starts its own loopback listener. No Docker, cloud account or existing database is needed.

## Run the example

Review the files and dependencies in an isolated folder on a trusted machine with Node 24.12+ and npm. The install downloads the locked packages. The tests use synthetic data.

```sh
npm ci --ignore-scripts
npm test
```

The test uses the standard `node --test` command. It fails if VibeRaven is absent. The fixture never falls back to a supplied database URL. Expected output includes these observations.

```text
retry counted once and the same person can join another team
team 1 cannot read or add a team 2 member
B waited for A, then lost the last seat without leaving a member row
```

## Break it and see why it matters

In the example only, change the full-team branch of `joinTeam` in [seats.cjs](seats.cjs) to commit instead of rolling back. Run `npm test` again. The losing user still receives `full` but a membership is stored. The final row check should fail. Restore the rollback and rerun.

[checks.cjs](checks.cjs) observes `pg_blocking_pids` before releasing the winning transaction. Failure to see waiting within the deadline means the test could not establish overlap. A single schedule cannot rule out other races.

## Reuse in your existing project

Keep your existing test runner. After reviewing and approving the exact dev dependencies, use [postgres.cjs](postgres.cjs) with a callback. It starts one disposable PostgreSQL instance and gives the callback three connected clients. Return or throw to close it. This version targets `@viberaven/pg` 0.2.3 and `pg` 8.23.1.

With Vitest, save this adapter as `seats.test.mjs` instead of copying `seats.test.cjs`. Copy the helper, business module, assertions and schema alongside it. Review the test selection and timeout before running.

```js
import { test } from 'vitest'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { withPostgres } = require('./postgres.cjs')
const { check } = require('./checks.cjs')

test('team seats', { timeout: 45000 }, async () => {
  await withPostgres(check)
})
```

If your project has an equivalent disposable database already, `check([owner, a, b])` can use that environment directly. It creates a role, a schema and tables. Run it only on a fresh empty test cluster that will be destroyed afterwards.

## Boundaries

This is a test fixture. The database owner is privileged. The application sets a transaction-local role to exercise RLS. A trusted backend must verify the actor, team and invitation independently. A caller with direct SQL access can change session state. This fixture does not test hosted Supabase Auth, JWT handling, the REST gateway, invitation delivery, billing or a real access-control boundary. Do not put the role setup into a live project.

The experiment uses READ COMMITTED. The application must handle commit uncertainty and retries according to its own rules. Keep secrets out of the test environment. The child process listens on loopback without a password, so use a trusted isolated machine.
