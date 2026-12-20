# Can two deliveries of one event credit a customer twice?

A worker sees no receipt for an event, then writes three credits. While that write is uncommitted, a second worker can make the same decision. Each worker looks correct on its own.

This VibeRaven example lets you check the two transactions, try a fix and see whether a second event can still get through. It uses invented event IDs and offline PostgreSQL. You can read all the inputs before running anything.

## Try a single check from chat

If you have the VibeRaven app connected, open [the original tool input](chat/before.json). It contains the entire synthetic schema and the test. Review it first. Calling the app sends that input to a remote service. A result summary may be generated. Keep your own data, credentials and project files out of this example.

> I want to know if two workers could apply the same credit twice. Use VibeRaven's race_two_users once with the exact JSON below. Tell me the rule, how many orders you tested, which broke it and what you could not verify. If you cannot run it, say so.

Paste the JSON with the request. For a separate check, repeat with [the repair](chat/fixed.json) or [two different events](chat/distinct.json). You can also [try an intentionally empty write](chat/empty.json). An answer based only on reading the SQL is a prediction. Look for a completed tool result.

## Keep the test in a project

Use a new directory for this example and Node.js 24.12 or later. Review the files and pinned dependency before approving a download. From this directory, run each command separately.

```sh
npm ci --ignore-scripts
npm run test:before
npm run test:db
npm run test:distinct
npm run test:empty
```

| Check | Expected exit | What the check shows |
|---|---:|---|
| `test:before` | 1 | Two transactions can both pass the existence check. |
| `test:db` | 0 | A unique event ID with conflict handling keeps one credit entry. |
| `test:distinct` | 0 | A different event still gets its own credits. |
| `test:empty` | 1 | Dropping every write fails the business rule. |

The negative controls are expected to fail. Inspect each report before the next run overwrites it. Local reports under `.viberaven/race` include statement text and data. Keep them private. For an existing application, review its own migration history, decide what both operations must do and ask before adding dependencies or scripts.

## Read the result

The test inserts a synthetic marker inside each transaction. It requires exactly one three-credit entry per distinct committed event. A rule that only checks for duplicates would pass an implementation that never credits anybody. Even the marker disappears on rollback. For the two positive cases [review.cjs](review.cjs) also checks that both requests committed in each local record. It reads PostgreSQL [command completion messages](https://www.postgresql.org/docs/18/protocol-message-formats.html) to require two markers and the expected number of [inserts](https://www.postgresql.org/docs/18/sql-insert.html) per order. It checks reported row counts for these statements. The invariant checks amounts separately. This extra check is specific to the example and CLI 2.0.2. It reads the most recent matching report and verifies consistency with the two reviewed input files. It cannot establish who wrote the files or when.

With CLI 2.0.2, `test:before` reported 140 of 252 tried orders breaking the original rule. The CLI schedules a separate session setup step for each request, so it tries more orders than the two requests alone. The repair and the distinct-event control reported no broken order. The empty action fails the business rule. These counts describe a bounded test at Read Committed. They give no production failure probability.

This covers SQL in a fresh database. It leaves HTTP retries, previously stored duplicates, permissions in your deployment, calls to another service and delivery of a response to the customer untested. The sample uses the default privileged database role. It cannot validate your RLS policy.
