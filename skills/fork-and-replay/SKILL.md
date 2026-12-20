---
name: fork-and-replay
description: "Use when an agent changed code in a Node or Next.js app on PostgreSQL and needs to see what the change does to real requests and rows before merging: fork the app with its data, replay the same HTTP requests on both versions, compare the working tree with HEAD, rewind code and rows together, or check whether a mixed-version rollout can fail. Runs locally with VibeRaven on Node.js 24.12+."
---

# VibeRaven: fork, replay and rewind a running app

Get permission before downloading or running code. To inspect a recorded example without a project, use

```sh
npx -y viberaven@2.0.2 run --app --example
```

It recomputes a decision from a recorded experiment: two versions of a small Express and Postgres app each pass the same eight requests on their own, 112 of 256 ways to move one session between them fail, and moving one remaining request to the new version passes. It changes no traffic and deploys nothing.

## In a project

1. `npx -y viberaven@2.0.2 run --plan` lists the workflows it found from filenames and SQL text. It does not run the app or execute SQL.
2. Ask the person before the next step. It starts their installed app code with their OS permissions.
3. `npx -y viberaven@2.0.2 run --app --check --base HEAD --probe /api/items --json` compares the working tree with HEAD: the same HTTP steps on two local servers, plus database state after each step. Exit 0 matched, 1 a difference or failed check, 2 incomplete evidence.
4. For a fixed contract, commit `viberaven.app.json` with `entry` and `steps`, then drop `--probe`. Use `"entry": "next"` for Next.js.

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

For two users at once on the database, use the `viberaven` skill (`npx -y viberaven@2.0.2 race --example`). For tests that need Postgres, use `real-postgres`.
