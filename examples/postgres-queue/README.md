# Can the second Postgres worker pick up a job while the first is busy?

Both jobs can end up with the right owner even when worker B spends the whole time waiting for worker A. This regression test checks the order of events as well as the final rows.

## Run it

Review the four files, then use Node.js 24 or newer and npm in the extracted folder.

```sh
npm ci --ignore-scripts
npm test
```

The first command installs the pinned development dependencies. The second starts a disposable PostgreSQL database on loopback with `@viberaven/pg`, runs the test with `node-postgres` and shuts it down. The two workers share that database. You do not need Docker, cloud credentials or an existing database.

## Break the test

1. Change `skipLocked = true` to `skipLocked = false` in `queue.test.cjs`, then run `npm test`. Worker B can wait in its claim until A releases the first row. The test should fail even though both jobs eventually have the expected owners.
2. Restore `skipLocked = true` and change `max: 2` to `max: 1`. The second worker now waits for a connection. The failure should identify `checkout`.
3. Restore `max: 2` and rerun the test.

## What a pass means

A holds the first job in an open transaction. B claims and commits the second job before A is released. The check gives B 1.1 seconds. A timeout means this overlap was unverified. A busy machine or a pool limit can cause it, so check where B waited.

This exercises the included claim query on a generated table. To test your worker, substitute its claim operation and fixtures in a dedicated disposable database. Keep both the order assertion and the final row check. The test makes real local writes. Do not point it at a shared database.
