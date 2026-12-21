---
name: postgres-race-condition-test
description: "Test a Postgres or Supabase app for race conditions: double booking, overselling the last item, a balance spent twice, a coupon used twice, a lost update. Runs two concurrent transactions in every order on a local PostgreSQL without Docker, shows the exact order that breaks the rule, and runs the same orders again after the fix. Use for check-then-insert code, SELECT then UPDATE, SELECT FOR UPDATE, isolation levels, or a Supabase rpc function that two users can call at the same time."
---

# Test two users at once on Postgres

A normal test runs one request after the other, so it passes even when two simultaneous requests break the rule. This test runs both requests in every order of their statements and reports the first order that fails.

It needs Node.js 24 or newer. It runs offline on PostgreSQL 18 compiled to WebAssembly, with your migration files. It never connects to your real database. The first run downloads the `viberaven` package from npm, so ask the user before running it.

## Steps

1. **Find the SQL both users run.** Trace the route or server action to its statements, or to the function it calls through `rpc`. Copy them. Do not write them from memory.
2. **Write the rule as SQL that returns true or false.** It must be true right after the setup rows are added. Compare amounts as well as duplicates.
3. **Save `viberaven.race.json`** in the project root:

   ```json
   {
     "format": 1,
     "rule": "The last seat is booked at most once and the seat count matches",
     "setup": "INSERT INTO events (id, seats_left) VALUES (1, 1)",
     "requests": [
       { "statements": ["SELECT book_seat(1, 'A')"] },
       { "statements": ["SELECT book_seat(1, 'B')"] }
     ],
     "invariant": "SELECT (SELECT count(*) FROM bookings WHERE event_id = 1) <= 1 AND (SELECT count(*) FROM bookings WHERE event_id = 1) + (SELECT seats_left FROM events WHERE id = 1) = 1",
     "evidence": "SELECT event_id, user_id FROM bookings ORDER BY user_id"
   }
   ```

   Each request is one transaction. Give it several statements if the app runs several inside one transaction.
4. **Run it.**

   ```bash
   npx -y viberaven@2.0.2 race --spec viberaven.race.json
   ```

   It reads `supabase/migrations`. For another folder add `--migrations <dir>`.
5. **Read the exit code.** `0`: the rule held in every order. `1`: an order broke it, and the output lists the steps. `2`: the test did not finish, which is not a pass.
6. **Check that the test can fail.** Before you trust a pass, change the rule to something that must be false, such as `SELECT NOT EXISTS (SELECT 1 FROM bookings)`, and run again. It should now fail in every order and say that this is not a race. If it passes, the requests wrote nothing.
7. **Fix, then run the same file again.** Show the user the order that broke and the change before you edit a migration.

## Fixes that usually hold

- **Check and write in one statement.** `UPDATE events SET seats_left = seats_left - 1 WHERE id = $1 AND seats_left > 0`, and insert the booking only if a row was updated.
- **Let a constraint decide.** Add a unique constraint and use `INSERT ... ON CONFLICT DO NOTHING`.
- **Lock the shared row first.** `SELECT ... FOR UPDATE` on the parent row, before counting its children.

`SELECT count(*)` followed by `INSERT` is not safe at the default isolation level, even inside a transaction or a function.

The reports in `.viberaven/` contain your SQL and test rows. Keep that folder out of git.

## What it does not test

- Your JavaScript, HTTP retries and external calls. It runs only the SQL you copied.
- Row level security, unless you set `role` and `claims` on a request. By default the statements run as an administrator.
- More than two users at once, or how often the problem happens in production.

To see it work without a project: `npx -y viberaven@2.0.2 race --example`. Spec format and method: https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md
