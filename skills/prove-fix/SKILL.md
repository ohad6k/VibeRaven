---
name: prove-fix
description: Use when the user suspects a bug in how their app writes to its Postgres or Supabase database and wants it proved or ruled out before patching, or wants a fix verified before it lands. First supported bug family - payment webhook event order (Stripe, Polar, Lemon Squeezy) where a late, older event overwrites a newer status such as "canceled". Runs `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@1.20.2 race` locally, offline, on the repo's own migrations and handler SQL. Not for apps without SQL migrations, SQLite/MySQL, or bugs that live outside the database.
---

# Prove a bug, verify the fix

This skill turns "I think this handler has a bug" into one of three verdicts, using the repo's own SQL:

| Verdict | Meaning |
|---|---|
| **PROVEN broken (k/n)** | Statements copied from the repo's handler, run on the repo's own migrations, break the rule in k of n explored orders, and the break needs no concurrency (one request fully after the other). |
| **HOLDS (0/n)** | The same, and no explored order breaks the rule. |
| **INCONCLUSIVE** | Something needed for a fair run is missing. Name it: "cannot find the status table", "event time not stored or not available", "migrations do not load", "the bug needs concurrent interleaving", and so on. |

Never force a proof. If a verdict needs a guess, the verdict is INCONCLUSIVE.

Every result also carries one label:
- `handler-derived`: every write statement in the spec is copied from the handler (or a SQL function it calls) and cites `file:line`.
- `model-only`: at least one statement was written from intent, not traced to code. A `model-only` result is never reported as a proven bug. Report it as INCONCLUSIVE with the untraced statement named.

## What runs, and on which engine

- The only tool is `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@1.20.2 race`. It loads the repo's migrations into a disposable local database, runs two requests in every bounded order of their statements, and checks an invariant after each order. Offline, no Docker, no account, nothing uploaded (never pass `--proof`).
- The engine is **PostgreSQL 18.6 compiled to WebAssembly (PGlite 0.5.16)**, several sessions in one in-process instance. It is not a native PostgreSQL server. `report.json` shows it under `version`.
- Consequence for verdicts:
  - **Delivery-order results** (one request finished before the other started) are plain sequential SQL. They are valid on this engine.
  - **Concurrency results** (a break or a hold that depends on statements interleaving) need native PostgreSQL semantics. With this engine they are `INCONCLUSIVE for concurrency`. Say so in every report, including HOLDS.
- `race` does not execute the app's JavaScript/TypeScript. It executes the SQL you trace out of it. That is why every statement must cite its source.

## What the user approves

Tell the user this before the first run:

1. Commands: only `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@1.20.2 race ...`. Suggest the allow rule `Bash(npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@1.20.2 race:*)` so it does not prompt each time. No `npm install`, no Docker.
   Network: the first run downloads the public `viberaven@1.20.2` package and its dependencies from the npm registry, once; nothing from the repo is sent. The flags keep it to that download: `--ignore-scripts` runs no package install scripts, `--no-audit` sends no dependency list to npm's advisory service, and `--no-update-notifier` skips npm's version check. Ask before that first download if the package is not cached yet.
2. Files written without asking: only under `.viberaven/` (race reports and this skill's working folder `.viberaven/prove/`). Suggest adding `.viberaven/` to `.gitignore` if it is not there.
3. Files changed only after an explicit yes: the fix (one new migration and the handler lines). Until then the fix exists only as a proposed patch in `.viberaven/prove/fix/`.

Create every working file (specs, scoped and fixed migration copies, the patch) with your file-writing tool, not with `mkdir`, `cp` or shell loops: those need extra approval under this permission set.

Never use `race --real` (needs Docker and pre-pulled images), `--proof` (uploads a summary), or `check --replay` (needs the app's dependencies installed) in this skill.

## Workflow (every bug family)

1. **Detect.** Find the code for the family (see the family section). Record `file:line` for each finding.
2. **Pre-flight.** Run every pre-flight check below. Any failure ends in INCONCLUSIVE with the reason.
3. **Trace.** Copy the write statements from the handler into SQL, one request per event. Write `.viberaven/prove/trace.md`: one row per spec statement with its source `file:line`, the original code line, and the SQL. Harness statements (seed rows, the event log table) are marked `harness`.
4. **Spec.** Write `.viberaven/prove/before.spec.json` (format below).
5. **Run.** `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@1.20.2 race . --spec .viberaven/prove/before.spec.json --out .viberaven/prove/before.report.json` (add `--migrations <dir>` only when pre-flight said so). Run it from the project root as one plain command: no `cd ... &&`, no pipes, no `cp`, so the user's allow rule matches and nothing else needs approval. Keep the full output.
6. **Classify** the output with the verdict rules below.
7. **Fix (only after PROVEN).** Write the patch, verify it in an isolated copy, show both outputs, and ask before applying. See "Fix workflow".

### Pre-flight checks

- **Node 24 or later.** Run `node --version`. Below 24: INCONCLUSIVE ("race needs Node 24+; install Node 24 locally"). Do not let the run fetch a Node runtime for you.
- **Migrations exist.** SQL migrations under `supabase/migrations/`, `migrations/`, `db/migrations/` or similar. Prisma `schema.prisma` without `migration.sql` files, Drizzle without generated SQL, SQLite or MySQL: INCONCLUSIVE ("no PostgreSQL migrations to load").
- **Status table found.** The table the handler writes the subscription or plan state to is created in those migrations. If not: INCONCLUSIVE ("cannot find the status table in migrations").
- **Schema names starting with `pg`.** Search migrations for `create schema` names that start with `pg` followed by any character (for example `pgboss`, `pgmq`). viberaven 1.20.2 does not reset such schemas between orders, so a stale row from one order can leak into the next and fake a break. If the rule's tables or anything they touch live in such a schema: INCONCLUSIVE ("schema `<name>` is not reset between orders in viberaven 1.20.2"). The only allowed workaround is a scoped copy (below) that renames the schema consistently in every copied statement and in the spec, recorded in `trace.md`.
- **Migrations load.** First run with the repo's own folder. If `race` reports `INCOMPLETE ... could not load` (common with Supabase baseline dumps that enable `pgsodium`, `pgjwt`, `vector`, `pg_graphql`, and with repos whose migration file names are not in dependency order), build a scoped copy:
  1. Create `.viberaven/prove/migrations/0001_scope.sql`.
  2. Copy verbatim, in migration order, every statement that creates or alters the status table, its types and enums, its constraints and indexes, and every function, trigger and policy that reads or writes it. Search all migrations for the table name to find them. Tables it references by foreign key: copy those too (Supabase's `auth.users` is already provided).
  3. Put a comment above each copied statement with its source `file:line`.
  4. Run with `--migrations .viberaven/prove/migrations` and mark the result `scoped schema` in the report.
  If a trigger or function on the table cannot be copied (for example it depends on an unavailable extension), the verdict is INCONCLUSIVE: a missing trigger could be the very guard you would report as absent.

### Verdict rules

Name the requests so the late delivery is the first order explored: request 1 (`id: "newer"`) is the newer event, request 2 (`id: "older"`) is the older event delivered late.

- Output `Race found a broken order` and the "Observed broken order" lists every `newer` step before every `older` step: **PROVEN broken (k/n)**, delivery order.
- Broken, but the observed order interleaves the two requests: **INCONCLUSIVE for concurrency** (break found only on the WASM engine; needs native PostgreSQL to confirm).
- `Held in n of n orders (0 broken)`: **HOLDS (0/n)** for delivery order; concurrency `INCONCLUSIVE` (WASM engine). Before reporting it, rule out a vacuous hold: a request that fails with an SQL error never logs itself, so the invariant holds for the wrong reason. Grep the records file (`.viberaven/prove/<name>.report.records.jsonl`, or `.viberaven/race/report.records.jsonl`) with the pattern `"k":0,.{0,400}` in `-o` mode. In order 0 (`newer` then `older`) `newer` must show `committed` true with empty `errs`. `older` may fail or be skipped only by the guard under test (for example a `RAISE` from the guard trigger). Any other error (`42703` missing column, `23502` not-null, `42P01` missing table, a foreign key) means the spec does not match the schema: fix the spec, or report INCONCLUSIVE with the error. Never report HOLDS from a run where a traced statement failed for a schema reason.
- `Race incomplete` or `Race engine did not return a result`: **INCONCLUSIVE** with the reason `race` printed.
- Any statement that is not traced: label `model-only`, and a "broken" output becomes INCONCLUSIVE ("statement X is not traced to code").

`k/n` is how many explored orders ended with the older write last. The proof is the single delivery order shown; k is not a probability.

### Spec format (viberaven 1.20.2)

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

## Bug family 1: payment webhook event order (shipped)

**The bug.** Stripe, Polar and Lemon Squeezy do not guarantee delivery order and retry failed deliveries. A handler that writes the status from each payload as it arrives lets a late, older `subscription.updated` (active) overwrite a newer `subscription.deleted` (canceled), so a canceled customer keeps paid access. Known, merged real-world fix: octree-labs/octree#452.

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
- An app-code guard (read the stored event time, compare, return early) cannot run in `race`. Translate it into the write's `WHERE` clause (`... WHERE k = v AND coalesce(last_event_at, 0) <= <event time>`), cite the comparison line, and add `translated guard` to the label. Its delivery-order verdict stands; read-then-write leaves a concurrency window, so concurrency stays INCONCLUSIVE.
- If the handler re-fetches the object from the provider (`stripe.subscriptions.retrieve`) and writes that, the bug does not apply in this form. Report INCONCLUSIVE ("status comes from a provider API call, which race cannot run") rather than HOLDS.

**INCONCLUSIVE causes specific to this family:** no handler writes a status to Postgres; the status table is not in migrations; the handler only handles one of the two events; the status is written by code you cannot trace (a dynamic table name, a generic helper you cannot resolve).

**Fix recipes** (smallest first; pick one that fits the code):
1. **Event-time guard trigger** (works with supabase-js `.upsert`/`.update` unchanged except one field): a migration that adds `<prefix>_event_created bigint not null default 0` to the status table and a `BEFORE UPDATE` trigger that returns `OLD` when `NEW.<col> < OLD.<col>`; the handler writes `event.created` (Stripe, seconds) or the event timestamp (Polar `timestamp`, Lemon Squeezy `meta`/`updated_at`) into that column.
2. **Conditional write** in the same statement: `UPDATE ... WHERE ... AND <col> <= $event_time`, or `ON CONFLICT ... DO UPDATE ... WHERE <table>.<col> <= EXCLUDED.<col>` (needs SQL or an RPC; supabase-js `.upsert` cannot express it).
Equal timestamps (same second) pass the guard; say so in the report.

## Fix workflow

1. Write the proposed patch to `.viberaven/prove/fix/`: the new migration file as it would be added to the repo, and `handler.diff` with the exact handler lines to change.
2. Build the isolated copy: `.viberaven/prove/fixed-migrations/` = the migrations used for the before run (the repo's folder copied, or the scoped file) plus the new migration as the last file. Do not touch the repo's own migrations folder.
3. Write `.viberaven/prove/after.spec.json`: identical to `before.spec.json` except the statements changed by `handler.diff`, each still citing the line it replaces.
4. Run `npx --yes --ignore-scripts --no-audit --no-fund --no-update-notifier viberaven@1.20.2 race . --spec .viberaven/prove/after.spec.json --migrations .viberaven/prove/fixed-migrations --out .viberaven/prove/after.report.json`, then apply the vacuous-hold check.
5. Control: when the guard is a trigger, copy the before migrations plus only the new column (no trigger) into `.viberaven/prove/control-migrations/` and run `after.spec.json` against it with `--out .viberaven/prove/control.report.json`; it should break again. This shows the guard, not the spec change, is what holds.
6. Show the user both outputs, the patch, and the verdicts. Ask: "Apply this migration and handler change to your repo?" Apply only after a clear yes. Do not deploy, run the migration on any real database, or commit.

## Report to the user

```
Verdict: PROVEN broken 35/70 (delivery order) | label: handler-derived | engine: PostgreSQL 18.6 on WASM (PGlite)
Rule: <rule>
Late order: newer <event> then older <event> -> <table>.<column> = <wrong value>
Traced from: <file:line>, <file:line>; migrations: repo folder | scoped schema
After fix (isolated copy): HOLDS 0/70 | control without guard: 35/70
Concurrency: INCONCLUSIVE (needs native PostgreSQL)
Not covered: <limits that apply>
Patch: .viberaven/prove/fix/  (not applied; say yes to apply)
```

## Limits (say the ones that apply)

- It proves the SQL the handler issues, not the handler's JavaScript. A tracing mistake changes the verdict; `trace.md` is there so the user can check every line.
- Concurrency verdicts are not given on this engine. Two deliveries at the same instant are a separate question.
- It does not show what is live in production: the deployed code or the live database may differ from the repo.
- Bugs outside Postgres (in-memory state, provider-side quantities, SQLite, MySQL) are out of scope.
- A Supabase baseline dump with unavailable extensions needs the scoped copy; a missing trigger or function in that copy makes the result INCONCLUSIVE.
- HOLDS covers the two events and the bounded orders in the spec, nothing more. It is not a security audit.

## Adding a bug family (extension point)

Each family is one section with the same six parts: the bug, detection, tracing rules, spec template (rule, setup, requests, invariant), verdict rules beyond the shared ones, and fix recipes. The workflow, pre-flight, labels, engine rule and approval rules above are shared and do not change. Planned families, not shipped in this skill yet:

| Family | Source | Needs |
|---|---|---|
| Regression replay: did an agent's edit change behaviour | BLAB2 | `viberaven verify` and app boot |
| Lost updates and double credits under concurrency | CONCUR, census G4 | a native PostgreSQL backend for concurrency verdicts |
| Known-bug replay: a fixed bug comes back | REALBUG | a stored spec per fixed bug, re-run in CI |
| Run the app's own handler instead of traced SQL | ANYSTACK app boot | app boot without Docker |
