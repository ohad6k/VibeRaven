<p align="center">
  <a href="https://viberaven.dev"><picture>
    <source media="(prefers-color-scheme: light)" srcset="./assets/hero-light.svg" />
    <img src="./assets/hero-dark.svg" alt="VibeRaven: the raven and the PostgreSQL elephant joined by three glowing threads, pg for real Postgres without Docker, race for two users at once, verify to replay every edit" width="100%" />
  </picture></a>
</p>

# VibeRaven

**Real checks for AI-built apps, on your machine, on real Postgres, with evidence you can replay.**

Your coding agent built the app. VibeRaven checks it the way real users will hit it. It reads your repo for what breaks before launch, runs your database code on real PostgreSQL 18 without Docker, and records each failure so the same run shows the fix worked. Open source. It runs on your machine, and the CLI needs no account.

<!-- [confirm after npm install] -->
```sh
npx -y viberaven@1.21.0 check            # what breaks before launch
npx -y viberaven@1.21.0 race --example   # two users at once, on real Postgres
npx -y viberaven@1.21.0 pg -- npm test   # your tests on real Postgres, no Docker
```

<p align="center">
  <a href="https://github.com/ohad6k/VibeRaven/releases"><img src="https://img.shields.io/npm/v/viberaven?label=npm&color=111" alt="npm version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-111" alt="MIT license" /></a>
  <a href="https://github.com/ohad6k/VibeRaven/stargazers"><img src="https://img.shields.io/github/stars/ohad6k/VibeRaven?style=social" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="https://viberaven.dev">Website</a> ·
  <a href="https://viberaven.dev/docs">Docs</a> ·
  <a href="https://viberaven.dev/engine">Engine</a> ·
  <a href="#set-up-your-agent">Set up your agent</a> ·
  <a href="./CHANGELOG.md">Changelog</a>
</p>

## What it does

### Find what breaks before launch

`npx -y viberaven@1.21.0 check` reads your migrations, server code and config. It flags a table without row level security, a missing Data API grant, a service role key that reaches the browser, env vars a fresh deploy will miss, and a Stripe webhook that skips the signature check. Each finding names the file and line when it can. `check` is built for apps on Supabase and Vercel.

`npx -y viberaven@1.21.0 changes` lists dated provider changes (Supabase, Vercel, Stripe, Next.js and others) that touch your repo, with the file and line.

### Run it on real Postgres

- **`race`** loads your Supabase migrations into real PostgreSQL, runs two users at the same moment, and tries the statement orders a normal test never hits: the last seat sold twice, a late Stripe webhook that turns a cancelled plan back on.
- **`pg`** starts PostgreSQL 18 in memory for one command: your test suite, Prisma migrations, Django tests, psql. Every connection gets its own backend, so locks, deadlocks and `SERIALIZABLE` behave as on a server. It is made for places without Docker, like a coding agent's sandbox. [How it works and its limits](./docs/pg.md)
- **`check --race`** and **`check --scene`** call your own server code from two or three users at once on a local PostgreSQL. A scene finding counts only after it fails twice.
- **`snapshot`**, **`fork`** and **`restore`** keep disposable local database state, so every run starts from the same data (Preview).

### Replay the evidence

- A broken race order replays byte for byte, so the same order shows whether your fix holds.
- **`verify record`** saves a run of your app's requests on a disposable local database. After your agent's edit, **`verify`** replays it and names the first response or database row that changed. Missing evidence is reported as INCOMPLETE, never as a match (Preview).
- Every result lands in `.viberaven/` as Markdown and JSON, so your agent and your git history can read it.

## Two users at once

```sh
npx -y viberaven@1.21.0 race --example
```

<!-- [confirm after npm install] -->
<p align="center"><img src="./assets/strength-race.svg" alt="viberaven race --example: Race found a broken order. 24 of 60 orders tried broke the rule: read committed 12/20, repeatable read 12/20, serializable 0/20. Replay record is byte-identical, including PostgreSQL protocol bytes." width="100%" /></p>

In the first broken order, A inserts, B inserts, A commits, B commits. The bundled guard-row fix completes all 60 orders with nothing broken. The example runs in an empty folder and leaves your migrations alone. Repeat it from the [booking example](./examples/race-capacity/).

## Your tests on real Postgres

<!-- [confirm after npm install] -->
```sh
npx -y viberaven@1.21.0 pg -- npm test                                # your test suite
npx -y viberaven@1.21.0 pg -- npx prisma migrate dev --name init      # Prisma, shadow database included
npx -y viberaven@1.21.0 pg -- python manage.py test                   # Django creates and drops its test database
npx -y viberaven@1.21.0 pg --sql supabase/schema.sql -- npm test      # load a schema first
npx -y viberaven@1.21.0 pg                                            # keep a server up for psql or any client
```

<!-- [confirm after npm install] -->
<p align="center"><img src="./assets/strength-pg.svg" alt="viberaven pg -- npm test: PostgreSQL 18.6 started in 887 ms. Two tests pass: two buyers for one seat, where the second waits for the first one's row lock, and eight connections with eight backends." width="100%" /></p>

It starts PostgreSQL 18 in memory, sets `DATABASE_URL` for your command, runs it, stops, and exits with your command's exit code. Every connection gets its own backend, so on the same lock test it gives the same results as native PostgreSQL: a row update waits for the holder, a deadlock gives `40P01`, a `SERIALIZABLE` write skew gives `40001`. It listens on 127.0.0.1 on a free port and never touches an existing database. <!-- [confirm after npm install] --> The first run downloads about 36 MB; after that the engine starts in about a second.

Use native PostgreSQL or Docker when you can. Use `viberaven pg` where you can't, such as a coding agent's sandbox. [Examples, compatibility and limits](./docs/pg.md)

## Replay after every edit

<!-- [confirm after npm install] -->
```sh
npx -y viberaven@1.21.0 verify record --url http://localhost:3000 --db $DATABASE_URL
# edit, then reset the database to the same starting data
npx -y viberaven@1.21.0 verify --url http://localhost:3000 --db $DATABASE_URL
```

<p align="center"><img src="./assets/strength-verify.svg" alt="viberaven verify after an edit: CHANGED at step 1 of 2, POST /api/items (create). The response name went from Blue Mug to blue mug, and the public.items row differs." width="100%" /></p>

`verify` replays the requests in `viberaven.verify.json` against your running app on a disposable database and compares every response and the database state after each one. SAME exits 0, CHANGED exits 1 and names the first difference, INCOMPLETE exits 3 when evidence is missing. It is a Preview: SAME covers only the requests on the tape. Use test data only.

## Fixes merged upstream

Bugs VibeRaven reproduced in open-source apps, fixed and merged by their maintainers:

- [supabase-community/nextjs-subscription-payments#8](https://github.com/supabase-community/nextjs-subscription-payments/pull/8): two first checkouts at once could lose a Stripe customer mapping. Merged December 1, 2026.
- [octree-labs/octree#452](https://github.com/octree-labs/octree/pull/452): a late Stripe `subscription.updated` event could reactivate a cancelled plan. Without the fix 10 of 20 event orders broke, with it 0 of 20. Merged November 25, 2026.

## Where you use it

<!-- [confirm after npm install] -->
- **Terminal or coding agent.** The commands above. `check` runs on Node 20+. `race` and `pg` need Node 24+, and the CLI turns on the flag they need. On Windows PowerShell, use `npx.cmd` if the execution policy blocks `npx`.
- **Local Studio.** `npx -y viberaven@1.21.0` opens the Studio in your browser: chat with Claude Code, Codex or Gemini CLI on your repo, the provider board, versions and diffs, **Race test** and **Verify** (under **More**). Pick an access mode (`ask`, `approve` or `full`) and run **Test connection** before chat.
- **Browser or phone.** Sign in at [viberaven.dev/app](https://viberaven.dev/app), connect a public GitHub repo and press **Check now**. Nothing to install.
- **GitHub pull requests.** Install the [VibeRaven PR Check](https://github.com/apps/viberaven-pr-check) app. Each pull request gets a check run and one comment with file and line. Free on public repositories.
- **MCP clients.** `npx -y @viberaven/mcp@1.21.0` runs the local tools over stdio. `https://viberaven.dev/mcp` is the hosted server for ChatGPT, Claude and others: it reads SQL you paste and public GitHub repos, not your local repo.

![VibeRaven local Studio](./assets/studio-3d.png)

## Set up your agent

From the root of your app, run the line for your agent. Add `--dry-run` to preview the changes first.

| Agent | Setup |
| --- | --- |
| Claude Code | `npx -y viberaven@1.21.0 init --agents claude` |
| Codex | `npx -y viberaven@1.21.0 init --agents codex` |
| Cursor | `npx -y viberaven@1.21.0 init --agents cursor` |
| Gemini CLI | `gemini extensions install https://github.com/ohad6k/VibeRaven --ref v1.21.0` |

Skills for any agent that reads them: `npx -y skills@1.7.0 add ohad6k/VibeRaven --skill viberaven`, and `--skill real-postgres` for tests that need a database.

One line in `CLAUDE.md` or `AGENTS.md` is enough for the database case:

> If no PostgreSQL is reachable, run tests as `npx -y viberaven@1.21.0 pg -- <command>`.

More clients and their limits: [agent hub](./AGENTS-HUB.md).

## Proof

| Frozen-engine check | Result |
| --- | --- |
| PostgreSQL isolation specs | **122/124** |
| Hidden new statement orders | **199/200**, native PostgreSQL 200/200 |
| Hidden real-app interleavings | **1,500/1,500**, native PostgreSQL 1,500/1,500 |
| Byte-equal replays | **80/80** |
| Leaks between sessions | **0** in 60 isolation cases |

`pg` gives the same results as native PostgreSQL 17.12 on the same lock test: a row update waits for the holder, opposite-order locks give `40P01` to one side, and a `SERIALIZABLE` write skew gives `40001` on commit. [Method and limitations](./docs/race.md#frozen-engine-proof)

## How it works

1. PostgreSQL 18.6 is compiled to WebAssembly (the PGlite project) and pinned.
2. Several real backends run in one Node process, each with its own session and locks.
3. `race` enumerates bounded statement orders against your rule. `pg` puts the same backends on a local port for any client.
4. A failure is recorded with its inputs, so it replays the same way.

## Packages

One product, a few npm packages. `npx -y viberaven@1.21.0` is all you need.

| Package | What it is | License |
| --- | --- | --- |
| `viberaven` | The `npx` entry; pins the CLI at the same version | MIT |
| `@viberaven/cli` | The CLI and the local Studio | MIT |
| `@viberaven/mcp` | Local tools over MCP stdio | MIT |
| `@viberaven/sessions` | Several PostgreSQL sessions in one process | Apache-2.0, with upstream notices |
| `@viberaven/pg` | The program behind `viberaven pg` | Apache-2.0 |

## Limitations

- `check` reads repository evidence. It does not show which policies or settings are live in Supabase or Vercel. A clear result is not a security audit, and you decide when to ship.
- `race` covers the SQL, inputs and bounded statement orders you supply. Rules beyond a simple count limit need an explicit [spec](./docs/race.md#explicit-spec). Omitted roles run as `postgres`.
- An incomplete run is not a pass. A replay needs the same migrations, spec, options and runtime.
- `pg` is for tests, agents and local runs, never production. No pgvector, PostGIS or persistence yet, and macOS is not tested yet.
- Cloud Auth, HTTP and external I/O are outside the offline race. Run only SQL you trust; the engine is not a security sandbox.
- No universal PostgreSQL compatibility is claimed, and no advantage over a plain coding agent at finding bugs.

## Research

[512 public Lovable repositories](https://viberaven.dev/blog/supabase-policies-512-lovable-repos): an October 2026 static-code study of a nonrandom sample of public GitHub Lovable projects with `supabase/migrations`. It describes migration files, not live databases.

## Contribute

This public repo carries the docs, skills, plugin files and examples. The npm packages hold the executable CLI and engine. Start with [Contributing](./CONTRIBUTING.md).

[Issues](https://github.com/ohad6k/VibeRaven/issues) · [Security](./SECURITY.md) · [Code of conduct](./CODE_OF_CONDUCT.md) · [Changelog](./CHANGELOG.md) · [Third-party notices](./notices/)

CLI and MCP: MIT. `@viberaven/sessions` and `@viberaven/pg`: Apache-2.0, with PostgreSQL and PGlite notices.
