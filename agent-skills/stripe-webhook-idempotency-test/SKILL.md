---
name: stripe-webhook-idempotency-test
description: "Test Stripe webhook idempotency: does a duplicate event credit, charge or provision a customer twice? Runs two deliveries of the same event at the same time against your Postgres or Supabase migrations, locally and without Docker, shows the order that applies it twice, and proves the fix. Use for double credits, duplicate orders, a processed-events table or Stripe retries. Also fits Polar, Lemon Squeezy and Paddle webhooks that write to Postgres."
---

# Test a webhook that arrives twice

Stripe can deliver the same event more than once, and two deliveries can overlap. A handler that first looks for the event ID and then writes passes every one-at-a-time test and still credits the customer twice.

It needs Node.js 24 or newer. It runs offline on PostgreSQL 18 compiled to WebAssembly, with your migration files. It uses no Stripe key and never connects to your real database. The first run downloads the `viberaven` package from npm, so ask the user before running it.

## Steps

1. **Trace the handler.** List every write it makes for one event, in order, and which of them share a transaction. Calls through supabase-js, `pool.query` or Prisma commit one by one, unless they run in one database function or an explicit transaction. **If they commit one by one, use the test under "When each call commits by itself" instead of steps 2 to 4.** `race` runs each request as one transaction, so a failed event insert also undoes the credit there, and a handler that credits twice in production can pass. Afterwards, also run steps 2 to 4 for each single statement or rpc that checks and writes, with that one statement in each request. Two of those can overlap inside the database, and the test for separate calls cannot show it.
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

   If JavaScript decides between two statements, such as `if (!inserted) return`, carry the result into the next one. Copied without the decision, a correct handler looks broken:

   ```json
   "statements": [
     "WITH first AS (INSERT INTO stripe_events (event_id) VALUES ('evt_1') ON CONFLICT DO NOTHING RETURNING 1) SELECT set_config('app.is_new', (SELECT count(*) FROM first)::text, true)",
     "INSERT INTO credits (customer, amount) SELECT 'cus_1', 10 WHERE current_setting('app.is_new') = '1'"
   ]
   ```
3. **Run it.**

   ```bash
   npx -y viberaven@2.0.2 race --spec viberaven.race.json
   ```

   It reads `supabase/migrations`. For another folder add `--migrations <dir>`.
4. **Read the exit code.** `0`: the rule held in every order. `1`: an order broke it, and the output lists the steps. `2`: the test did not finish, which is not a pass.
5. **Fix, then run the same orders again.** Show the user the failing order and the change first.
6. **Check that real events still count.** Change the second request to `evt_2` and the rule to `SELECT (SELECT coalesce(sum(amount), 0) FROM credits) < 20`. Now every order must break the rule, because both events add credits, and the output says that this is not a race. If any order passes, the fix also drops real events.

## When each call commits by itself

This test runs the calls of two deliveries in every order, and also stops the first delivery after each call and delivers the event again. That second part finds a handler that records the event first and then loses the credit.

1. Save `separate-commits.mjs` in the project root. Replace the example calls with the handler's own SQL, one function per database call, in the same order.

   ```js
   import pg from 'pg';

   const setup = 'TRUNCATE credits, stripe_events';
   const rule = 'SELECT (SELECT coalesce(sum(amount), 0) FROM credits) = 10 AS ok';
   // One function per call. Return 'stop' where the handler returns early. Keep values it read in `state`.
   const calls = [
     async (db) => (await db.query("SELECT 1 FROM stripe_events WHERE event_id = 'evt_1'")).rowCount > 0 && 'stop',
     async (db) => { await db.query("INSERT INTO credits (customer, amount) VALUES ('cus_1', 10)"); },
     async (db) => { await db.query("INSERT INTO stripe_events (event_id) VALUES ('evt_1')"); },
   ];
   // supabase-js returns an error and does not throw. List the calls, counted from 0, whose `error` the handler does not check.
   const ignoresError = [];

   const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
   await db.connect();
   // The script empties tables, so it runs only on the temporary database of `viberaven pg`.
   const temporary = /^postgresql:\/\/postgres@127\.0\.0\.1:\d+\/postgres\?sslmode=disable$/.test(process.env.DATABASE_URL);
   if (!temporary || !/wasm/.test((await db.query('SELECT version()')).rows[0].version)) throw Error('Stop: this is not the temporary test database');
   const errors = new Set();
   async function holds(order) {
     await db.query(setup);
     const next = { A: 0, B: 0 }, state = { A: {}, B: {} }, ended = {};
     for (const who of order) {
       if (ended[who]) continue;
       const call = next[who]++;
       try { ended[who] = (await calls[call](db, state[who], who)) === 'stop'; }
       catch (error) { ended[who] = !ignoresError.includes(call); errors.add(`call ${call}: ${error.message}`); }
     }
     return (await db.query(rule)).rows[0].ok;
   }
   const orders = (a, b) => a && b
     ? [...orders(a - 1, b).map((o) => 'A' + o), ...orders(a, b - 1).map((o) => 'B' + o)]
     : ['A'.repeat(a) + 'B'.repeat(b)];
   async function check(name, list) {
     const broken = [];
     for (const order of list) if (!(await holds(order))) broken.push(order);
     console.log(`${name}: ${broken.length} of ${list.length} orders broke the rule`, broken.slice(0, 3).join(' '));
     if (broken.length) process.exitCode = 1;
   }
   const n = calls.length;
   await check('One after the other', ['A'.repeat(n) + 'B'.repeat(n)]);
   await check('Both at once', orders(n, n));
   await check('First stops midway, then a retry', calls.map((_, k) => 'A'.repeat(k) + 'B'.repeat(n)));
   if (errors.size) console.log('Database errors seen:', [...errors].join(' | '));
   await db.end();
   ```

2. Run it. `--supabase` applies `supabase/migrations` first. For another folder use `--sql <file>` for each migration instead. The script needs the `pg` package: if the project does not have it, `npm install --no-save pg` adds it without changing `package.json`.

   ```bash
   npx -y viberaven@2.0.2 pg --supabase -- node separate-commits.mjs
   ```

3. Read the three lines. `AABABB` means two calls of delivery A, one of B, one of A, then two of B. If "One after the other" already breaks, check the rule and the copied SQL first. If both are right, you found a bug that needs no overlap: it happens on every second delivery. Fix it in the same way. A unique violation under "Database errors seen" is fine only if the handler stops at that error. If it does not check `error` after that call, add the number of the call to `ignoresError` and run again. Any other error means a call did not run. A handler that claims the event for a limited time fails the third line, because the retry here comes at once. Let the claim expire immediately in the test.

4. After the fix, put the new calls in the script and run it again. With `--supabase` the command also sets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, so a test can call the app's real handler twice with `Promise.all` and check the saved rows.

Delete the script afterwards, or keep it with the tests if the user wants it.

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

Through supabase-js, put this statement in a database function and call it with `rpc`, because two separate calls cannot be made safe this way. Allow only the server to use the table and the function. By default every role can execute a new function, including `anon`. A new table is open to `anon` in older projects and closed to `service_role` in newer ones:

```sql
alter table public.stripe_events enable row level security;
grant select, insert on public.stripe_events to service_role;

create function public.credit_once(p_event text, p_customer text, p_amount int)
returns void language sql set search_path = '' as $$
  with first as (
    insert into public.stripe_events (event_id) values (p_event)
    on conflict do nothing
    returning event_id
  )
  insert into public.credits (customer, amount)
  select p_customer, p_amount from first;
$$;
revoke execute on function public.credit_once(text, text, int) from public, anon, authenticated;
grant execute on function public.credit_once(text, text, int) to service_role;
```

If the table with the credits is new too, it needs the same two lines.

Stripe sometimes creates two events with different IDs for the same change. Its documentation says to recognize those by the ID of the object in `data.object` together with `event.type` (https://docs.stripe.com/webhooks#handle-duplicate-events). If one Checkout Session or invoice must count once, make its ID unique too.

If the table already exists, add the unique constraint in a new migration and look for existing duplicates before you apply it. Recording the event in one request and the credits in another can lose the credits when the second one fails.

The reports in `.viberaven/` contain your SQL and test rows. Keep that folder out of git.

## What it does not test

- The Stripe signature, the HTTP response and Stripe's retry schedule.
- Events of different types that arrive out of order. The `stripe-webhook-event-ordering-test` skill in the same repository covers a late, older event that overwrites a newer status.
- Calls to other services, such as sending an email twice.

Spec format and method: https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md
