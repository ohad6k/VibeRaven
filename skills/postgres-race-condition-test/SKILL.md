---
name: postgres-race-condition-test
description: "Postgres race condition and concurrency testing for an app or Supabase project: double booking, overselling the last item, a balance spent twice, a coupon used twice, a lost update. Runs two concurrent transactions in every order on a local PostgreSQL without Docker, shows the exact order that breaks the rule, and runs the same orders again after the fix. Use for check-then-insert code, SELECT then UPDATE, SELECT FOR UPDATE, isolation levels, or a Supabase rpc function that two users can call at the same time."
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

   Each request is one transaction. Give it several statements only if the app runs them inside one transaction or one database function. Check these five cases, because each can give a wrong answer:

   - **Calls that commit one by one** (supabase-js, `pool.query`, Prisma without `$transaction`). `race` can pass on code that breaks in production. Use the test under "When each call commits by itself". Then also run `race` for each single statement or rpc that checks and writes, with that one statement in each request.
   - **JavaScript that decides between two statements,** such as `if (seats < 1) return`. Carry the value it read into the next statements. Do not check the table again in their `WHERE`: that reads a fresh value and hides the race.

     ```json
     "statements": [
       "SELECT set_config('app.seats', seats_left::text, true) FROM events WHERE id = 1",
       "INSERT INTO bookings (event_id, user_id) SELECT 1, 'A' WHERE current_setting('app.seats')::int > 0",
       "UPDATE events SET seats_left = current_setting('app.seats')::int - 1 WHERE id = 1 AND current_setting('app.seats')::int > 0"
     ]
     ```
   - **The answer, not only the rows.** A function that finds a free seat, writes the caller to it and returns true can tell two people yes, while the row holds only the second one. A rule about the row then passes. Store what each caller was told and test that:

     ```json
     "setup": "CREATE TABLE told (who text, yes boolean); INSERT INTO seats VALUES (1, NULL)",
     "requests": [
       { "statements": ["INSERT INTO told SELECT 'A', take_seat(1, 'A')"] },
       { "statements": ["INSERT INTO told SELECT 'B', take_seat(1, 'B')"] }
     ],
     "invariant": "SELECT count(*) <= 1 FROM told WHERE yes",
     "evidence": "SELECT who, yes FROM told ORDER BY who"
     ```

     Save the answer the way the function gives it:

     - JSON: `(take_seat(1, 'A')->>'success')::boolean`, with the function's own field name.
     - A row with a column that says yes: `(SELECT success FROM take_seat(1, 'A'))`.
     - One value or null: `take_seat(1, 'A') IS NOT NULL`. One row or null: `(SELECT id FROM take_seat(1, 'A')) IS NOT NULL`.
     - A set of rows, empty for no: `EXISTS (SELECT 1 FROM take_seat(1, 'A'))`.
     - Nothing, with an error for no: `INSERT INTO told SELECT 'A', true FROM take_seat(1, 'A')`.

     With a role in the requests, add `GRANT INSERT ON told TO authenticated` and both users to `setup`. The printed fix talks about the `told` table. Ignore it and repair the function.

     Before you trust a pass, set the rule to `SELECT count(*) = 0 FROM told WHERE yes AND who = 'A'`, run again, and do the same with `'B'`. Each must break in some orders. If one holds, that caller never got a yes and the test proves nothing.
   - **Row level security.** The statements run as an administrator and skip every policy. If the app runs them as a signed-in user, add `"role": "authenticated", "claims": { "sub": "<user id>", "role": "authenticated" }` to each request, with two different users unless you test a double click.
   - **Isolation level.** The test uses READ COMMITTED, the PostgreSQL default. If the app opens serializable transactions, add `"isolation": ["read committed", "serializable"]` and read the `serializable:` line of the output. The exit code is still 1 when only READ COMMITTED breaks.
4. **Run it.**

   ```bash
   npx -y viberaven@2.0.2 race --spec viberaven.race.json
   ```

   It reads `supabase/migrations`. For another folder add `--migrations <dir>`.
5. **Read the exit code.** `0`: the rule held in every order. `1`: an order broke it, and the output lists the steps. `2`: the test did not finish, which is not a pass.
6. **Check that the test can fail.** Before you trust a pass, change the rule to something that must be false, such as `SELECT NOT EXISTS (SELECT 1 FROM bookings)`, and run again. It should now fail in every order and say that this is not a race. If it passes, the requests wrote nothing.
7. **Fix, then run the same file again.** Show the user the order that broke and the change before you edit a migration.

## When each call commits by itself

1. Save `separate-commits.mjs` in the project root. Replace the example calls with the app's own SQL, one function per database call, in the same order. For a double click, use the same user in A and B. If a table refers to `auth.users`, start `setup` with `INSERT INTO auth.users (id) VALUES ('<user id>') ON CONFLICT DO NOTHING;`.

   ```js
   import pg from 'pg';

   const setup = 'TRUNCATE bookings, events; INSERT INTO events (id, seats_left) VALUES (1, 1)';
   const rule = 'SELECT (SELECT count(*) FROM bookings) <= 1 AS ok';
   // One function per call. Return 'stop' where the code returns early. Keep values it read in `state`.
   const calls = [
     async (db, state) => { state.left = (await db.query('SELECT seats_left FROM events WHERE id = 1')).rows[0].seats_left; return state.left < 1 && 'stop'; },
     async (db, state, who) => { await db.query('INSERT INTO bookings (event_id, user_id) VALUES (1, $1)', [who]); },
     async (db, state) => { await db.query('UPDATE events SET seats_left = $1 WHERE id = 1', [state.left - 1]); },
   ];
   // supabase-js returns an error and does not throw. List the calls, counted from 0, whose `error` the code does not check.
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
   if (errors.size) console.log('Database errors seen:', [...errors].join(' | '));
   await db.end();
   ```

2. Run it. `--supabase` applies `supabase/migrations` first. For another folder use `--sql <file>` for each migration instead. The script needs the `pg` package: if the project does not have it, `npm install --no-save pg` adds it without changing `package.json`.

   ```bash
   npx -y viberaven@2.0.2 pg --supabase -- node separate-commits.mjs
   ```

3. Read the output. `ABAABB` lists whose call ran at each step. If "One after the other" already breaks, check the rule and the copied SQL first. If both are right, you found a bug that needs no overlap: it happens on every second request. Fix it in the same way. A unique violation under "Database errors seen" is the constraint doing its job only if the app stops at that error. If the code does not check `error` after that call, add its number to `ignoresError` and run again. Any other error means a call did not run.

4. After the fix, put the new calls in the script and run it again. With `--supabase` the command also sets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, so a test can call the app's real function twice with `Promise.all` and check the saved rows.

Delete the script afterwards, or keep it with the tests if the user wants it.

## Fixes that usually hold

- **Check and write in one statement.** `UPDATE events SET seats_left = seats_left - 1 WHERE id = $1 AND seats_left > 0`, and insert the booking only if a row was updated.
- **Let a constraint decide.** Add a unique constraint and use `INSERT ... ON CONFLICT DO NOTHING`.
- **Lock the shared row first.** `SELECT ... FOR UPDATE` on the parent row, before counting its children.

`SELECT count(*)` followed by `INSERT` is not safe at the default isolation level, even inside a transaction or a function.

The reports in `.viberaven/` contain your SQL and test rows. Keep that folder out of git.

## What it does not test

- Your JavaScript, HTTP retries and external calls. It runs only the SQL you copied.
- Row level security, unless you set `role` and `claims` as in step 3.
- Your own server. The engine is PostgreSQL 18 compiled to WebAssembly. A broken order really ran there. A pass covers the orders it lists.
- Two single statements that overlap inside the database, in the test for separate calls. Use `race` for those, with one statement per request.
- More than two users at once, or how often the problem happens in production.

To see it work without a project: `npx -y viberaven@2.0.2 race --example`. Spec format and method: https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md
