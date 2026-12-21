---
name: stripe-webhook-duplicate-events-test
description: "Test whether a duplicate Stripe webhook event credits, charges or provisions a customer twice, and prove the idempotency fix. Runs two deliveries of the same event at the same time against your Postgres or Supabase migrations, locally and without Docker, and shows the order that applies it twice. Use for webhook idempotency, a processed-events table, double credits, duplicate orders, or Stripe retries. Also fits Polar, Lemon Squeezy and Paddle webhooks that write to Postgres."
---

# Test a webhook that arrives twice

Stripe can deliver the same event more than once, and two deliveries can overlap. A handler that first looks for the event ID and then writes passes every one-at-a-time test and still credits the customer twice.

It needs Node.js 24 or newer. It runs offline on PostgreSQL 18 compiled to WebAssembly, with your migration files. It uses no Stripe key and never connects to your real database. The first run downloads the `viberaven` package from npm, so ask the user before running it.

## Steps

1. **Trace the handler.** List every write it makes for one event, in order, and which of them share a transaction. Calls through supabase-js or a pool are separate transactions unless they run in one database function or an explicit transaction.
2. **Save `viberaven.race.json`** with the same event in both requests. Replace the statements with the ones from the handler:

   ```json
   {
     "format": 1,
     "rule": "Each Stripe event adds 10 credits once",
     "setup": "",
     "requests": [
       { "statements": [
         "INSERT INTO credits (customer, amount) SELECT 'cus_1', 10 WHERE NOT EXISTS (SELECT 1 FROM stripe_events WHERE event_id = 'evt_1')",
         "INSERT INTO stripe_events (event_id) VALUES ('evt_1')"
       ] },
       { "statements": [
         "INSERT INTO credits (customer, amount) SELECT 'cus_1', 10 WHERE NOT EXISTS (SELECT 1 FROM stripe_events WHERE event_id = 'evt_1')",
         "INSERT INTO stripe_events (event_id) VALUES ('evt_1')"
       ] }
     ],
     "invariant": "SELECT (SELECT coalesce(sum(amount), 0) FROM credits) = 10 * (SELECT count(DISTINCT event_id) FROM stripe_events)",
     "evidence": "SELECT customer, amount FROM credits"
   }
   ```

   The rule must be true before the first request. Compare amounts with recorded events, so that an event marked as processed without its credits also fails.
3. **Run it.**

   ```bash
   npx -y viberaven@2.0.2 race --spec viberaven.race.json
   ```

   It reads `supabase/migrations`. For another folder add `--migrations <dir>`.
4. **Read the exit code.** `0`: the rule held in every order. `1`: an order broke it, and the output lists the steps. `2`: the test did not finish, which is not a pass.
5. **Fix, then run the same orders again.** Show the user the failing order and the change first.
6. **Check that real events still count.** Change the second request to `evt_2` and the rule to `SELECT (SELECT coalesce(sum(amount), 0) FROM credits) < 20`. Now every order must break the rule, because both events add credits, and the output says that this is not a race. If any order passes, the fix also drops real events.

## The fix that holds

Make the event ID unique, and record the event and its effect in one statement or one transaction:

```sql
create table stripe_events (event_id text primary key);

with first as (
  insert into stripe_events (event_id) values ($1)
  on conflict do nothing
  returning event_id
)
insert into credits (customer, amount)
select $2, $3 from first;
```

If the table already exists, add the unique constraint in a new migration and look for existing duplicates before you apply it. Recording the event in one request and the credits in another can lose the credits when the second one fails.

The reports in `.viberaven/` contain your SQL and test rows. Keep that folder out of git.

## What it does not test

- The Stripe signature, the HTTP response and Stripe's retry schedule.
- Events of different types that arrive out of order. The `prove-fix` skill in the same repository covers a late, older event that overwrites a newer status.
- Calls to other services, such as sending an email twice.

Spec format and method: https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md
