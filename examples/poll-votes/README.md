# Two HTTP 204s. Which row changed?

A visitor votes in two polls. Both tallies are public, but voting has closed in one poll. Each update asks for a minimal HTTP response. In this example both calls return 204, even when the policy lets the visitor change the wrong poll.

## Try it

Use Node.js 24 or newer with npm. Extract the example into a new folder. Read the code and the pinned dependencies first. The test needs no Supabase project, account, Docker or live settings. Do not add credentials. Installing dependencies can contact npm.

```sh
npm ci --ignore-scripts
npm test
```

The test script starts VibeRaven's temporary PostgreSQL 18 database and local Supabase-compatible REST API, applies the migration and seed, and runs the test with an anonymous key created for this run. It stops the database when the test exits. The test reads both rows before writing and checks their IDs and tallies afterwards.

```text
open: HTTP 204, votes 10 -> 11
closed: HTTP 204, votes 20 -> 20
```

## Make it fail

In [001_polls.sql](supabase/migrations/001_polls.sql), change only the last line to

```sql
  for update to anon using (not accepting) with check (not accepting);
```

Run `npm test` again. The HTTP codes and total number of votes added stay the same. The open poll stays at 10 and the closed poll jumps to 21. The test should fail. Restore the original line and run it again.

## Use the idea in a project

Name one row that should change and one that should stay put. Confirm the starting state on a disposable database. Run an operation as the intended role. Check the saved values by row ID. Keep the existing test command and add a separate database script only with the project owner's agreement.

This fixture intentionally allows anonymous updates of a tally. It demonstrates a policy test, not a voting system. It does not enforce one vote per person or test concurrent updates. The local REST implementation covers a subset of Supabase. It does not run hosted Auth, a production gateway or a full PostgREST server. Use the team's own stack for those checks. Review any project code, network calls and endpoints before running it.

[VibeRaven source and local testing guide](https://github.com/ohad6k/VibeRaven/blob/main/docs/pg.md) · [Supabase testing guide](https://supabase.com/docs/guides/local-development/testing/overview)
