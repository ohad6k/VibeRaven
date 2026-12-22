---
name: stripe-webhook-event-ordering-test
description: "Test Stripe webhook event ordering: can a late, older event overwrite a newer one, so that a canceled customer becomes active again? Runs the handler's SQL on the repository's own Postgres or Supabase migrations with the events out of order, locally and offline, and verifies the fix before it lands. Also for Polar and Lemon Squeezy subscriptions. Not for apps without SQL migrations, for SQLite or MySQL, or for bugs outside the database."
---

# Stripe webhook events out of order: prove the bug, verify the fix

This skill turns "I think this handler has a bug" into one of these verdicts, using the repo's own SQL:

| Verdict | Meaning |
|---|---|
| **PROVEN broken (k/n)** | Statements copied from the repo's handler, run on the repo's own migrations, break the rule in k of n explored orders, and the break needs no concurrency (one request fully after the other). |
| **PROVEN broken (two workers)** | Only for a handler that fetches the status from Stripe. The app's own handler, run twice at once with a stand-in for Stripe, saves the older status last. |
| **BROKEN when the two overlap (k/n)** | The same statements break the rule only when the two requests interleave. This is not a delivery-order bug. |
| **HOLDS (0/n)** | The same, and no explored order breaks the rule. |
| **INCONCLUSIVE** | Something needed for a fair run is missing. Name it: "cannot find the status table", "event time not stored or not available", "migrations do not load", and so on. |

Never force a proof. If a verdict needs a guess, the verdict is INCONCLUSIVE.

Every result also carries one label:
- `handler-derived`: every write statement in the spec is copied from the handler (or a SQL function it calls) and cites `file:line`.
- `handler-executed`: the test ran the app's own handler with a stand-in for Stripe. Only for "When the handler fetches from Stripe".
- `model-only`: at least one statement was written from intent, not traced to code. A `model-only` result is never reported as a proven bug. Report it as INCONCLUSIVE with the untraced statement named.

## What runs, and on which engine

- One tool does the work, except when the handler fetches the status from Stripe (that section names a second command): `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@2.0.2 race`. It loads the repo's migrations into a disposable local database, runs two requests in every bounded order of their statements, and checks an invariant after each order. Offline, no Docker, no account, nothing uploaded (never pass `--proof`).
- The engine is **PostgreSQL 18.6 compiled to WebAssembly (PGlite 0.5.16)**, several sessions in one in-process instance. It is not a native PostgreSQL server. `report.json` shows it under `version`.
- Consequence for verdicts:
  - **Delivery-order results** (one request finished before the other started) are plain sequential SQL. They are valid on this engine.
  - **Overlap results** (a break or a hold that depends on statements interleaving) ran on this engine and not on a native server. A broken order really happened here. Report it as `BROKEN when the two overlap`, name the engine, and keep it apart from the delivery-order verdict.
- `race` does not execute the app's JavaScript/TypeScript. It executes the SQL you trace out of it. That is why every statement must cite its source.

## What the user approves

Tell the user this before the first run:

1. Commands: only `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@2.0.2 race ...`, and the `pg` command in "When the handler fetches from Stripe" if that section applies. Ask before the first run of each. The user's own permission settings decide about every later run; do not suggest changing them. No Docker. `race` needs no `npm install`. The `pg` command needs the app's dependencies, so ask before you install them.
   Network: the first run downloads the public `viberaven` package and its dependencies from the npm registry, once; nothing from the repo is sent. The flags keep it to that download: `--ignore-scripts` runs no package install scripts, `--no-audit` sends no dependency list to npm's advisory service, and `--no-update-notifier` skips npm's version check.
2. Files written without asking: only under `.viberaven/` (race reports and this skill's working folder `.viberaven/prove/`). Suggest adding `.viberaven/` to `.gitignore` if it is not there.
3. Files changed only when the user asked for a fix, or after a yes: one new migration and the handler lines. Until then the fix exists only as a proposed patch in `.viberaven/prove/fix/`.

Create every working file (specs, scoped and fixed migration copies, the patch) with your file-writing tool, so that the user can read each file as it is written.

Never use `race --real` (needs Docker and pre-pulled images), `--proof` (uploads a summary), or `check --replay` (needs the app's dependencies installed) in this skill.

## Workflow

1. **Detect.** Find the webhook handler (see "The bug" below). Record `file:line` for each finding.
2. **Pre-flight.** Run every pre-flight check below. Any failure ends in INCONCLUSIVE with the reason.
3. **Trace.** Copy the write statements from the handler into SQL, one request per event. Write `.viberaven/prove/trace.md`: one row per spec statement with its source `file:line`, the original code line, and the SQL. Harness statements (seed rows, the event log table) are marked `harness`.
4. **Spec.** Write `.viberaven/prove/before.spec.json` (format below).
5. **Run.** `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@2.0.2 race . --spec .viberaven/prove/before.spec.json --out .viberaven/prove/before.report.json` (add `--migrations <dir>` only when pre-flight said so). Run it from the project root as one plain command, so that the user sees exactly what runs. Keep the full output.
6. **Classify** the output with the verdict rules below.
7. **Fix (only after PROVEN).** Write the patch, verify it in an isolated copy, show both outputs, and ask before applying. See "Fix workflow".

### Pre-flight checks

- **Node 24 or later.** Run `node --version`. Below 24: INCONCLUSIVE ("race needs Node 24+; install Node 24 locally"). Do not let the run fetch a Node runtime for you.
- **Migrations exist.** SQL migrations under `supabase/migrations/`, `migrations/`, `db/migrations/` or similar. Prisma `schema.prisma` without `migration.sql` files, Drizzle without generated SQL, SQLite or MySQL: INCONCLUSIVE ("no PostgreSQL migrations to load").
- **Status table found.** The table the handler writes the subscription or plan state to is created in those migrations. If not: INCONCLUSIVE ("cannot find the status table in migrations").
- **Migrations load.** First run with the repo's own folder. If `race` reports `INCOMPLETE ... could not load` (common with Supabase baseline dumps that enable `pgsodium`, `pgjwt`, `vector`, `pg_graphql`, and with repos whose migration file names are not in dependency order), build a scoped copy:
  1. Create `.viberaven/prove/migrations/0001_scope.sql`.
  2. Copy verbatim, in migration order, every statement that creates or alters the status table, its types and enums, its constraints and indexes, and every function, trigger and policy that reads or writes it. Search all migrations for the table name to find them. Tables it references by foreign key: copy those too (Supabase's `auth.users` is already provided).
  3. Put a comment above each copied statement with its source `file:line`.
  4. Run with `--migrations .viberaven/prove/migrations` and mark the result `scoped schema` in the report.
  If a trigger or function on the table cannot be copied (for example it depends on an unavailable extension), the verdict is INCONCLUSIVE: a missing trigger could be the very guard you would report as absent.

### Verdict rules

Name the requests so the late delivery is the first order explored: request 1 (`id: "newer"`) is the newer event, request 2 (`id: "older"`) is the older event delivered late.

- Exit code 1, `k of n orders tried broke the rule`, and the "Observed broken order" lists every `newer` step before every `older` step: **PROVEN broken (k/n)**, delivery order. `race` then also prints `The rule fails even one call at a time, so this is not a race. The invariant or the logic disagrees.` That is expected here, and it is the proof: a late event needs no overlap.
- `Race found a broken order`, and the observed order interleaves the two requests: **BROKEN when the two overlap (k/n)**. It is not a delivery-order bug. Say that a native server was not tested.
- `Held in n of n orders (0 broken)`: **HOLDS (0/n)** for the listed orders on this engine. Before reporting it, rule out a vacuous hold: a request that fails with an SQL error never logs itself, so the invariant holds for the wrong reason. Grep the records file (`.viberaven/prove/<name>.report.records.jsonl`, or `.viberaven/race/report.records.jsonl`) with the pattern `"k":0,.{0,400}` in `-o` mode. In order 0 (`newer` then `older`) `newer` must show `committed` true with empty `errs`. `older` may fail or be skipped only by the guard under test (for example a `RAISE` from the guard trigger). Any other error (`42703` missing column, `23502` not-null, `42P01` missing table, a foreign key) means the spec does not match the schema: fix the spec, or report INCONCLUSIVE with the error. Never report HOLDS from a run where a traced statement failed for a schema reason.
- `Race incomplete` or `Race engine did not return a result`: **INCONCLUSIVE** with the reason `race` printed.
- Any statement that is not traced: label `model-only`, and a "broken" output becomes INCONCLUSIVE ("statement X is not traced to code").

`k/n` is how many explored orders ended with the older write last. The proof is the single delivery order shown; k is not a probability.

### Spec format

```json
{
  "format": 1,
  "rule": "After the newer <event> and an older <event> are both processed, <table>.<column> must reflect the newer event",
  "setup": "CREATE TABLE public.prove_ev_log(ev text primary key); INSERT INTO ... seed row ...",
  "requests": [
    { "id": "newer", "statements": ["<SQL traced from handler for the newer event>", "INSERT INTO public.prove_ev_log VALUES ('newer')"] },
    { "id": "older", "statements": ["<SQL traced from handler for the older event>", "INSERT INTO public.prove_ev_log VALUES ('older')"] }
  ],
  "invariant": "SELECT NOT (EXISTS(SELECT 1 FROM public.prove_ev_log WHERE ev='newer') AND EXISTS(SELECT 1 FROM public.prove_ev_log WHERE ev='older') AND <state still reflects the older event>)",
  "evidence": "SELECT <key>, <status columns> FROM <table>",
  "isolation": ["read committed"],
  "notes": "newer.1 <- path/to/route.ts:42; older.1 <- path/to/route.ts:42; seed <- harness"
}
```

Rules for the spec:
- At most 3 statements per request, at most 8,000 bytes per statement, one boolean row from the invariant.
- The event log insert is inside each request, so a request that fails or is skipped by a guard that raises does not count as processed.
- The seed row satisfies foreign keys (for Supabase, insert the user into `auth.users(id)` first with `ON CONFLICT DO NOTHING`) and represents a customer who is currently active, with an earlier event time if the table stores one (use 100; newer event 300; older event 200).
- Use the same literal values the handler would write for the payload you describe (status strings, booleans, plan ids), copied from the code.

## The bug: payment webhook event order

Stripe, Polar and Lemon Squeezy do not guarantee delivery order and retry failed deliveries. A handler that writes the status from each payload as it arrives lets a late, older `subscription.updated` (active) overwrite a newer `subscription.deleted` (canceled), so a canceled customer keeps paid access. Known, merged real-world fix: octree-labs/octree#452.

**Detect the handler.**
- Stripe: `constructEvent`, `constructEventAsync`, `webhooks.constructEvent`, `stripe-signature`; events `customer.subscription.updated|deleted|created`, `checkout.session.completed`, `invoice.paid`.
- Polar: `validateEvent` from `@polar-sh/sdk/webhooks`, `webhook-signature`; events `subscription.updated|canceled|revoked|active`.
- Lemon Squeezy: `x-signature` with an HMAC of the raw body; events `subscription_updated|cancelled|expired|resumed`.
- Common places: `app/api/**/webhook*/route.ts`, `pages/api/**/webhook*.ts`, `supabase/functions/*webhook*/index.ts`, `src/routes/**`.

**Trace the writes.** For each of the two events, copy what the handler does to the database:
- supabase-js `.from('t').update({a: x}).eq('k', v)` becomes `UPDATE public.t SET a = x WHERE k = v`.
- `.upsert({k, a})` becomes `INSERT INTO public.t (k, a) VALUES (...) ON CONFLICT (<primary key or onConflict option>) DO UPDATE SET a = EXCLUDED.a` (every provided column).
- `.insert(...)` becomes `INSERT`. `.rpc('f', {p: x})` becomes `SELECT public.f(p => x)`; the function body comes from the migrations, so the result stays `handler-derived`.
- Prisma or Drizzle calls on PostgreSQL: the equivalent SQL; cite the call.
- An app-code guard (read the stored event time, compare, return early) cannot run in `race`. Translate it into the write's `WHERE` clause (`... WHERE k = v AND coalesce(last_event_at, 0) <= <event time>`), cite the comparison line, and add `translated guard` to the label. Its delivery-order verdict stands. The translation hides the gap between the read and the write, so say that two workers at once were not tested.
- If the handler fetches the object from the provider (`stripe.subscriptions.retrieve`) and writes that, a late event alone cannot break it, and `race` cannot run the API call. Two workers at once still can. Do not report HOLDS. Follow "When the handler fetches from Stripe" below, and skip `trace.md` and the spec files.

**INCONCLUSIVE causes specific to this bug:** no handler writes a status to Postgres; the status table is not in migrations; the handler only handles one of the two events; the status is written by code you cannot trace (a dynamic table name, a generic helper you cannot resolve).

**Fix recipes**
1. **Read the current state from Stripe, with a guard.** Prefer this for Stripe. Its documentation says not to use `created` to order events, because different events can share a second (https://docs.stripe.com/webhooks#event-ordering). The handler takes only the ID from the event, fetches the subscription and writes that. Two workers can still save the older answer last, so add the lock or the version check from step 5 of the next section, and verify it with the overlap test there instead of `race`.
2. **Event-time guard,** when the handler cannot call the provider. Add `event_at bigint not null default 0` to the status table, write the event's time into it as a number (Stripe `created`, or the time of the Polar or Lemon Squeezy event in milliseconds), and keep the newer status in a trigger. It works with supabase-js `.upsert` and `.update`:

   ```sql
   create function keep_newer_status() returns trigger language plpgsql as $$
   begin
     if new.event_at < old.event_at then
       new.status := old.status;           -- repeat for every column that belongs to the status
       new.period_end := old.period_end;
       new.event_at := old.event_at;
     end if;
     return new;
   end $$;
   create trigger keep_newer_status before update on subscriptions
     for each row execute function keep_newer_status();
   ```

   Do not `return old`. An older event can carry something the newer one lacks, such as the user ID in `checkout.session.completed`, and that would be lost.
3. **Conditional write:** `ON CONFLICT ... DO UPDATE ... WHERE <table>.event_at <= EXCLUDED.event_at`. It skips the whole row, so use it only when the older event carries nothing else. It needs SQL or an rpc.

Recipes 2 and 3 do not order two events from the same second. One of the two arrival orders still ends wrong. Say so in the report.

## When the handler fetches from Stripe

One worker reads `active` from Stripe. The customer cancels. A second worker reads `canceled` and saves it. Then the first worker saves its older `active`. In our runs with a forced overlap, fetch-then-save ended wrong in 20 of 20.

1. **Look for a guard that covers the fetch and the write together:** a lock taken before the fetch in the same transaction, or a version check in the write. A lock taken after the fetch does not help, and neither does comparing in code before the write. No guard: go on to the test.
2. **Ask before this test.** Unlike `race`, it runs the app's own handler, with a stand-in for Stripe, on a temporary local PostgreSQL. It needs the app's dependencies installed. Command, from the project root:
   - `pg`, Prisma or Drizzle, connecting with `DATABASE_URL`: `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@2.0.2 pg --no-report -- node --test .viberaven/prove/overlap.test.mjs`
   - supabase-js: add `--supabase` after `pg`. It loads `supabase/migrations` and sets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for the test.
   - Rows the handler needs, such as a customer and its `auth.users` row: put them in `.viberaven/prove/overlap-seed.sql` and add `--sql .viberaven/prove/overlap-seed.sql` before `--no-report`. With `--supabase`, also add `--no-seed`, which keeps other seed files out, so that every run starts with the same rows. Without `--supabase` that option is refused.
3. **Write `.viberaven/prove/overlap.test.mjs`.** Import the real handler, or the function it calls after the signature check. If it creates its own Stripe client, pass the stand-in the way the app allows, or report INCONCLUSIVE and name that line. Do not copy the handler into the test. Import it from the path in an environment variable such as `HANDLER`, so that the same test runs the repo's handler, the fixed one and the one without the guard. Keep both cases: a subscription that already has a row, and one that has none yet.

```js
import test from 'node:test';
import assert from 'node:assert/strict';
const wait = ms => new Promise(done => setTimeout(done, ms));

// Answers with the status at the time of the request. The first answer is slow.
let current, reads;
const stripe = { subscriptions: { async retrieve(id) {
  const status = current;
  await wait(reads++ ? 0 : 300);
  return { id, status }; // add the fields the handler reads
} } };

// Without --supabase: run the migrations here first.
// sub_1 has a row in overlap-seed.sql. sub_2 has none, because the first insert needs its own guard.
for (const id of ['sub_1', 'sub_2']) test(`a slow read cannot reactivate ${id}`, async () => {
  current = 'active';
  reads = 0;
  const slow = handle(id); // call the real handler with the stand-in
  for (let i = 0; !reads && i < 1000; i++) await wait(5); // until the slow worker has read `active`
  assert.ok(reads, 'the handler never read from Stripe');
  current = 'canceled';
  await Promise.all([slow, handle(id)]);
  assert.equal(await savedStatus(id), 'canceled'); // read it back from the table
});
```

4. **Read the result.** It fails because the saved status is `active`: **PROVEN broken (two workers)**, label `handler-executed`. It passes and step 1 found a guard: **HOLDS for this overlap**. It passes and step 1 found no guard: **INCONCLUSIVE**. A handler that compares in code before the write passes this test, and still fails when the other worker saves between the comparison and the write. Any other error is a fault in the test, not a result. The two writes run one after the other here, so a failure does not depend on the engine.
5. **Fix, smallest first.**
   - The app holds a transaction (`pg`, Prisma, Drizzle): begin, `select pg_advisory_xact_lock(hashtextextended($1, 0))` with the subscription ID, fetch, write, commit. Set a Stripe timeout and `maxNetworkRetries: 0`, because the lock holds a connection while Stripe answers.
   - supabase-js cannot hold a transaction across the fetch. Add `version bigint not null default 1` to the status table. Read `version`, fetch, then update with `version = old + 1` where `version` is still the old value. No row updated: start again from the read, a few times, then fail the job so that it is retried. For the first insert, use an insert that does nothing on conflict, and start again when it wrote no row.
   - One row per customer: use the customer ID for the lock or the version, list the customer's subscriptions with `status: 'all'`, and choose which one sets the status. The default list leaves out canceled ones.
6. **Verify in the isolated copy.** Put the fixed handler and the migration in `.viberaven/prove/fix/`, and the repo's migrations plus the new one in `.viberaven/prove/fixed-migrations/`. Run the same test with `HANDLER` set to the fixed file and, with `--supabase`, `--migrations .viberaven/prove/fixed-migrations`. It must pass. Then remove each guard in a copy and run again. It must fail. Steps 3 to 5 of "Fix workflow" are for `race` only; step 6 applies here too.
7. **Report** with this form:

```
Verdict: PROVEN broken (two workers) | label: handler-executed | engine: PostgreSQL 18.6 on WASM (PGlite)
Order: worker 1 reads active, Stripe changes to canceled, worker 2 saves canceled, worker 1 saves active
Handler: <file:line>; stand-in for Stripe; row exists: <saved status>; no row yet: <saved status>
After fix (isolated copy): canceled in both cases | without the guard: active
Not covered: how often it happens, and rows that are already wrong (sync them again from Stripe)
Patch: .viberaven/prove/fix/  (applied to the working tree | not applied; say yes to apply)
```

## Fix workflow

1. Write the proposed patch to `.viberaven/prove/fix/`: the new migration file as it would be added to the repo, and `handler.diff` with the exact handler lines to change.
2. Build the isolated copy: `.viberaven/prove/fixed-migrations/` = the migrations used for the before run (the repo's folder copied, or the scoped file) plus the new migration as the last file. Do not touch the repo's own migrations folder.
3. Write `.viberaven/prove/after.spec.json`: identical to `before.spec.json` except the statements changed by `handler.diff`, each still citing the line it replaces.
4. Run `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@2.0.2 race . --spec .viberaven/prove/after.spec.json --migrations .viberaven/prove/fixed-migrations --out .viberaven/prove/after.report.json`, then apply the vacuous-hold check.
5. Control: when the guard is a trigger, copy the before migrations plus only the new column (no trigger) into `.viberaven/prove/control-migrations/` and run `after.spec.json` against it with `--out .viberaven/prove/control.report.json`; it should break again. This shows the guard, not the spec change, is what holds.
6. Show the user both outputs, the patch, and the verdicts. If they already asked you to fix it, apply the migration file and the handler change in the working tree and show the diff. If they asked only for a check, ask first: "Apply this migration and handler change to your repo?" Either way, do not deploy, run the migration on any real database, or commit without a separate yes.

## Report to the user

```
Verdict: PROVEN broken 35/70 (delivery order) | label: handler-derived | engine: PostgreSQL 18.6 on WASM (PGlite)
Rule: <rule>
Late order: newer <event> then older <event> -> <table>.<column> = <wrong value>
Traced from: <file:line>, <file:line>; migrations: repo folder | scoped schema
After fix (isolated copy): HOLDS 0/70 | control without guard: 35/70
Overlap: held in the listed orders | BROKEN when the two overlap (this engine, no native server)
Not covered: <limits that apply>
Patch: .viberaven/prove/fix/  (applied to the working tree | not applied; say yes to apply)
```

## Limits (say the ones that apply)

- It proves the SQL the handler issues, not the handler's JavaScript. A tracing mistake changes the verdict; `trace.md` is there so the user can check every line.
- Overlap results come from PostgreSQL compiled to WebAssembly. A native server was not tested.
- It does not show what is live in production: the deployed code or the live database may differ from the repo.
- Bugs outside Postgres (in-memory state, provider-side quantities, SQLite, MySQL) are out of scope.
- A Supabase baseline dump with unavailable extensions needs the scoped copy; a missing trigger or function in that copy makes the result INCONCLUSIVE.
- HOLDS covers the two events and the bounded orders in the spec, nothing more. It is not a security audit.
