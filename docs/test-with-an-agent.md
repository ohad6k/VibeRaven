# Test a change with VibeRaven

An API can send the right response and still write the wrong rows. VibeRaven lets you check both on a local copy. If you already have a disposable PostgreSQL server that matches production, you can run your suite there. The [two-worker example](../examples/postgres-queue) shows what to assert.

[Run a two-request app comparison](../examples/same-response) to see why an HTTP 200 and one written row can still hide a regression. For a connected local MCP server, [try the synthetic race example](mcp.md#local-mcp-server) in a folder the owner approved. Merely listing the tools does not test execution.

## Start with the question

| What do you need to know? | Where to start | Evidence to ask for |
| --- | --- | --- |
| Did my existing database tests actually run? | Read the project test command and its URL variable. If no server is available, use `pg` below. | Test names, passes, failures and skips. |
| Can two workers make progress at once? | Run the [SKIP LOCKED test](../examples/postgres-queue). Remove `SKIP LOCKED` and repeat. | The second worker must finish **before** the first releases its job. Both final owners can be correct even if it waited. |
| Can a retry apply the same credit twice? | [Compare two concurrent deliveries](../examples/credit-once). Test a different event and a deliberately empty write. | Which transactions committed, how many credits were saved and whether a plain serial run also failed. CLI 2.0.2 can report success if both requests rolled back. |
| Did an RLS policy allow exactly the intended update? | [Try the two polls](../examples/poll-votes) as `anon`. | Both calls return 204 here. Assert the new value by ID and the unchanged value of the other row. Reverse the policy to check that the test fails. |
| Can a signed-out user see a draft? | Use `pg --supabase` and your own REST client. Include a public row and a hidden row. | Assert both row IDs, and repeat with the policy deliberately widened on a disposable copy. |
| Did a change alter a request or what it saved? | Compare a trusted Node or Next.js working tree with its baseline using [the app workflow](../README.md#compare-your-own-app). | Requests exercised, responses and rows after each step. Name anything the local copy could not reproduce. |

## Run one existing test suite

Read the project scripts and fixture SQL first. Use test data on a trusted machine. A local database does not prevent an application from calling other services. Exclude live credentials and check for hard-coded endpoints. Get permission before fetching a package or running project code. These examples use Node.js 24 or newer.

```sh
npx -y viberaven@2.0.2 pg -- npm test
```

The runner supplies `DATABASE_URL` to the child command and discards the database on exit. If your tests read `TEST_DATABASE_URL`, map that name explicitly. Use the actual name, such as `QUEUE_TEST_DATABASE_URL`, when it differs. Other names, such as `DIRECT_URL` and `POSTGRES_URL`, keep their values and can still reach your real database. [Check them first](./pg.md#other-database-variables-keep-their-values).

```sh
npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test
```

For a project with Supabase migrations and supabase-js REST tests, run from the app directory.

```sh
npx -y viberaven@2.0.2 pg --supabase -- npm test
```

With `supabase/migrations` present, `supabase/seed.sql` loads automatically if it exists. Review it first. Use `--no-seed` to disable automatic loading. Read the migration report. If a setup step failed or a required test was skipped, say what remains unverified. A passing exit code alone cannot establish policy behavior. The local API covers a subset of PostgREST. Use the full Supabase stack for Auth, Storage, Realtime and Edge Functions.

## Keep what worked

A one-time run requires no changes to project instructions. With the project owner's permission, install the runner as a pinned dev dependency and add a separate script. Keep `npm test` intact. Check the lockfile and use the project's package manager.

```sh
npm install --save-dev --save-exact @viberaven/pg@0.2.3 --ignore-scripts
```

For example, add the property shown here inside `scripts` in `package.json` if the name is free.

```json
{
  "test:db": "viberaven-pg --url-env TEST_DATABASE_URL -- npm test"
}
```

Run `npm run test:db`. Keep only the flags your test needed. For a Supabase REST suite, replace `--url-env TEST_DATABASE_URL` with `--supabase`. On another change, run the same check and verify the assertion still catches a broken case. Reuse the [native PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html) test environment when exact version, extension behavior or server configuration matters.

## What a useful result looks like

> The queue test ran on two local PostgreSQL sessions. Worker B committed job 2 while A still held job 1. With `SKIP LOCKED` removed, B waited and the assertion failed. We checked this order on the local runner. Other timings and hosted deployment behavior remain untested.

Keep the command, package version, observed behavior and limits with the change if your team wants a reproducible example. Do not share raw test output containing credentials or customer data.

## Ask an agent

> Check whether my database tests really ran. Use the project's existing setup first. If you need a different runner, explain why and ask before installing it. Show the assertion, the rows it checked and anything skipped.

A team can choose to record its tested command in the project README. Only add an agent skill or shared instructions if the team explicitly wants that integration. The [agent setup](../README.md#use-with-your-agent) has a preview. A hosted guide can explain the command. Execution requires the local project.
