---
name: api-regression-diff
description: "Find API regressions after a refactor: replay the same HTTP requests on the old and new version of a Node or Next.js app with PostgreSQL, and diff the responses and the database rows. Use when an agent changed code and you need to see what really changed before merging, to compare the working tree with HEAD, to rewind code and data together, or to check whether a mixed-version rollout can fail. Runs locally with VibeRaven on Node.js 24.12+."
---

# Diff API responses and database rows between two versions

Get permission before downloading or running code. To inspect a recorded example without a project, use

```sh
npx -y viberaven@2.0.2 run --app --example
```

It recomputes a decision from a recorded experiment: two versions of a small Express and Postgres app each pass the same eight requests on their own, 112 of 256 ways to move one session between them fail, and moving one remaining request to the new version passes. It changes no traffic and deploys nothing.

## In a project

1. `npx -y viberaven@2.0.2 run --plan` lists the workflows it found from filenames and SQL text. It does not run the app or execute SQL.
2. Ask the person before the next step. It starts their installed app code with their OS permissions.
3. Write `viberaven.app.json` in the project root with the app's own routes. Take the paths and bodies from the code. Cover every write that the change touches, then read the result:

   ```json
   {"entry": "server.js", "steps": [
     {"method": "POST", "path": "/api/orders", "body": {"item": "mug", "qty": 2}, "status": 201},
     {"method": "POST", "path": "/api/orders/1/cancel", "status": 200},
     {"path": "/api/orders", "status": 200}
   ]}
   ```

   Use 1 to 16 steps, and `"entry": "next"` for Next.js. Each version starts with a fresh local database built from its own migrations, so IDs start again. List only steps that succeed (200 to 399). A step that expects an error makes the result inconclusive, so compare changed error messages in the source diff.
4. Both versions need the same list, so it must be in the commit you compare with. If the code change is already in the working tree, ask the person, then commit only this file. Their other changes stay uncommitted:

   ```sh
   git add viberaven.app.json
   git commit -m "test: add API request list" -- viberaven.app.json
   ```

5. Compare the working tree with that commit: `npx -y viberaven@2.0.2 run --app --check --base HEAD --json`. It sends the same steps to two local servers and compares the response and the database rows after each step. Exit 0 matched, 1 a difference or failed check, 2 incomplete evidence.
6. Read the row changes as well as the responses. A step can return the same body and still stop writing a row. Decide for each difference whether the change was meant to cause it. Fix the ones that were not, then run the same command again. The output names the tables and counts the changed rows. It does not print values, so read the source diff to see which column changed.
   - Response headers are not compared, except the status, the content type and redirects. Check cookies and cache headers yourself.
   - A random value in a response, such as a token, shows as a difference in every run. Make it fixed for the test.
7. A match covers requests that succeed. If the change splits or merges SQL statements or transactions, also check a write that fails halfway. `run --app --check` accepts only successful steps, so use a test: in a local test database for each version, add a trigger that raises an exception on the table written second, send the same request and compare the rows left behind. In one refactor both versions answered 500, and only the new one had lost stock for an order that was never saved.

For one GET route and no file, use `run --app --check --base HEAD --probe <path>` with a route that exists in the app. It cannot show a write that went missing.

## Fork, change, rewind

`npx -y viberaven@2.0.2 run --app` starts two local copies of the app, a base and a fork, and prints their URLs.

1. Edit files in the temporary Fork directory. The original source stays in place.
2. Type `restart` to reload the fork with its current data. Type `diff` to replay HTTP requests against both branches. POST steps can change both local databases.
3. Type `save draft` for a private checkpoint. `rewind` returns code and rows to the fork point, `rewind draft` loads the saved code and data, and `fork` replaces the fork from the current base.
4. Type `merge reviewed` to try a three-way merge in a third local app. It leaves Git and both live branches intact.
5. Type `quit` to end the session. Reopen a saved point with `npx -y viberaven@2.0.2 run --app --restore draft`.

## Needs

Node 24.12+, a trusted Git root with dependencies installed, a supported PostgreSQL schema or numbered SQL migrations, and a Next.js app or a Node server that reads `PORT` and `DATABASE_URL` or `POSTGRES_URL` and binds to 127.0.0.1.

## Rules

- Run only on code the person trusts. It is not a sandbox.
- MATCH covers only the reported steps. OBSERVED is not an approval. INCONCLUSIVE is not a pass.
- Checkpoints in `.viberaven-points` hold plaintext source and data. Keep them out of commits.
- External services, process memory and live provider accounts are outside rewind. Use local test data only.
- With the local MCP server, use `viberaven_verify_compare` with `{"mode":"app","trusted":true}` only after the person approves running the app.

For two users at once on the database, use `postgres-race-condition-test`. For tests that need Postgres, use `postgres-test-without-docker`.
