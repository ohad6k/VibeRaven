<p align="center"><a href="https://viberaven.dev"><img src="./assets/logo.png" alt="VibeRaven" width="110" /></a></p>

<h1 align="center">VibeRaven</h1>

<p align="center"><i>Find production bugs without production.</i></p>
<p align="center"><i>Race conditions, double charges and silent data loss, caught on real Postgres before a single user hits them.</i></p>

<p align="center">
  <a href="https://www.npmjs.com/package/viberaven"><img src="https://img.shields.io/npm/v/viberaven?label=version&color=2f81f7&style=flat" alt="version" /></a>
  <a href="./docs/pg.md"><img src="https://img.shields.io/badge/postgres-18-8b5cf6?style=flat" alt="postgres 18" /></a>
  <a href="#use-with-your-agent"><img src="https://img.shields.io/badge/works%20with-4%20agents-f0883e?style=flat" alt="works with 4 agents" /></a>
  <a href="./docs/mcp.md"><img src="https://img.shields.io/badge/mcp-33%20tools-2f81f7?style=flat" alt="mcp 33 tools" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea043?style=flat" alt="license MIT" /></a>
</p>

<p align="center"><b>24 of 60</b> runs double-booked the last seat · <b>0</b> after the fix · no Docker · one command</p>

<p align="center">
  <a href="https://viberaven.dev">Website</a> ·
  <a href="https://viberaven.dev/docs">Docs</a> ·
  <a href="#use-with-your-agent">Use with your agent</a> ·
  <a href="./CHANGELOG.md">Changelog</a> ·
  <code> npx -y viberaven@1.22.0 </code>
</p>

Give your AI agent real users before you have any.

Run real PostgreSQL, reproduce hidden bugs, and verify what changes in your app. Open source, on your machine, with no Docker and no account.

## Quick start

```sh
npx -y viberaven@1.22.0
```

Opens the local Studio in your browser, for you or your coding agent.

<details>
<summary>Run it from the terminal instead</summary>

- `npx -y viberaven@1.22.0 race --example`: two users at once on a bundled booking example.
- `npx -y viberaven@1.22.0 pg -- npm test`: your test suite on real PostgreSQL 18.
- `npx -y viberaven@1.22.0 check`: repository checks before launch on Supabase and Vercel.

`check` runs on Node 20+. `race` and `pg` need Node 24+, and the CLI turns on the flag they need. On Windows PowerShell, use `npx.cmd` if the execution policy blocks `npx`.

</details>

## What it finds

- **Two users at once.** `race` runs two users on real PostgreSQL in the statement orders a normal test never hits, then replays the broken order byte for byte.
- **The same payment twice.** A duplicate credit grant, two first checkouts at once, or a late Stripe webhook that turns a cancelled plan back on.
- **What a change did to your data (Preview).** After your agent's edit, `verify` replays the same requests and names the first response or database row that changed.

<p align="center"><img src="./assets/card-race.jpg" alt="Two users at once on real Postgres: 24/60 orders broke. Read committed 12 broke, repeatable read 12 broke, serializable 0 broke." width="100%" /></p>

## Real bugs it caught

| What the user did | What HTTP said | What happened to the data |
| --- | --- | --- |
| Placed a bet, and the client sent the request again | 200 on both calls | Two coupons, and the stake taken from the balance twice |
| Deleted a linked resource | 204 | The row was still there. The delete went to the wrong table |
| Duplicated a product | 201 | The copy lost its weight (`weight_grams` null), which shipping is computed from |

From 36 real bug fixes in public Lovable + Supabase apps. `verify --base --head` (Preview) compared the code before and after each fix, reached a verdict on some of them, and caught these. Those runs used verify fixes made during the test that are not in 1.22.0 yet. It can't run Edge Functions, Storage or Auth yet.

Fixes merged upstream: [supabase-community/nextjs-subscription-payments#8](https://github.com/supabase-community/nextjs-subscription-payments/pull/8), [octree-labs/octree#452](https://github.com/octree-labs/octree/pull/452), [timgit/pg-boss#1039](https://github.com/timgit/pg-boss/pull/1039), and a contribution to Supabase's RLS testing guide, [supabase/supabase#54021](https://github.com/supabase/supabase/pull/54021): two-session write checks.

## How it works

1. A real PostgreSQL 18 runs in-process on your machine, with no Docker.
2. Your app's Supabase migrations apply to it, and your real supabase-js code runs against a local Supabase-compatible API, with row level security.
3. The scenario is replayed as two users at once, as the same request twice, or on two versions of your code, and the data is compared.

## Use with your agent

From the root of your app, run the line for your agent. Add `--dry-run` to preview the changes first.

| Agent | Setup |
| --- | --- |
| Claude Code | `npx -y viberaven@1.22.0 init --agents claude` |
| Codex | `npx -y viberaven@1.22.0 init --agents codex` |
| Cursor | `npx -y viberaven@1.22.0 init --agents cursor` |
| Gemini CLI | `gemini extensions install https://github.com/ohad6k/VibeRaven --ref v1.22.0` |
| MCP | `npx -y @viberaven/mcp@1.22.0` runs the local tools over stdio |

Skills: `npx -y skills@1.7.0 add ohad6k/VibeRaven --skill viberaven`, and `--skill real-postgres` for tests that need a database. More clients and their limits: [agent hub](./AGENTS-HUB.md).

## More

<details>
<summary><b>Two users at once</b> (<code>race</code>)</summary>

```sh
npx -y viberaven@1.22.0 race --example
```

Recorded output from the bundled example (elapsed time varies):

```text
At most 2 bookings per event: 60 orders, 24 broken, 0 waiting; 1.495s total
  read committed: 12/20 broken
  repeatable read: 12/20 broken
  serializable: 0/20 broken
First broken order 001101 (read committed); COMMIT A=true, B=true
Replay record is byte-identical, including PostgreSQL protocol bytes.
```

In the first broken order of `race --example`, A inserts, B inserts, A commits, B commits. The bundled guard-row fix completes all 60 orders with nothing broken. The example runs in an empty folder and leaves your migrations alone. Repeat it from the [booking example](./examples/race-capacity/).

In your repo, write `viberaven.race.json` for the rule you changed: setup, two requests and the SQL that must stay true. Then run `npx -y viberaven@1.22.0 race`. Start from the [spec template](./docs/race.md#explicit-spec).

- **`race`** loads your Supabase migrations into real PostgreSQL and checks your rule, such as the last seat sold twice or a late Stripe webhook that turns a cancelled plan back on.
- **`check --race`** and **`check --scene`** call your own server code from two or three users at once on a local PostgreSQL. A scene finding counts only after it fails twice.
- **`snapshot`**, **`fork`** and **`restore`** keep disposable local database state, so every run starts from the same data (Preview).

</details>

<details>
<summary><b>The same payment twice</b> (fixes merged upstream)</summary>

Bugs reproduced and fixed in open-source projects, merged by their maintainers:

- [supabase-community/nextjs-subscription-payments#8](https://github.com/supabase-community/nextjs-subscription-payments/pull/8): two first checkouts at once could lose a Stripe customer mapping. Merged December 1, 2026.
- [octree-labs/octree#452](https://github.com/octree-labs/octree/pull/452): a late Stripe `subscription.updated` event could reactivate a cancelled plan. Without the fix 10 of 20 event orders broke, with it 0 of 20. Merged November 25, 2026.
- [timgit/pg-boss#1039](https://github.com/timgit/pg-boss/pull/1039): the retention sweep could delete a completed flow parent before it released its dependents, so the child job stayed blocked for good. Merged December 12, 2026.

Contributed to Supabase's documentation: [supabase/supabase#54021](https://github.com/supabase/supabase/pull/54021) adds two-session write checks to the RLS testing guide. Merged December 14, 2026.

</details>

<details>
<summary><b>What a change did to your data</b> (<code>verify</code>, Preview)</summary>

```sh
npx -y viberaven@1.22.0 verify record --url http://localhost:3000 --db $DATABASE_URL
# edit, then reset the database to the same starting data
npx -y viberaven@1.22.0 verify --url http://localhost:3000 --db $DATABASE_URL
```

`verify` replays the requests in `viberaven.verify.json` against your running app on a disposable database and compares every response and the database state after each one. SAME exits 0, CHANGED exits 1 and names the first difference, INCOMPLETE exits 3 when evidence is missing, never a match. It is a Preview: SAME covers only the requests on the tape. Use test data only.

`verify --base <ref> --head <ref> --recipe <file>` (Preview) runs one recipe on two revisions of a Supabase app, each on a fresh PostgreSQL 18 with that revision's migrations. MATCH exits 0, DIFFERENCE exits 1 and names the first step, table and field, INCONCLUSIVE exits 2 with the reason. It runs project code, so use it on a trusted repo.

<p align="center"><img src="./assets/card-verify.jpg" alt="Replay your app after every edit: CHANGED at step 1 of 2. The replay leaves the recorded run at create, the first difference." width="100%" /></p>

</details>

<details>
<summary><b>Real PostgreSQL without Docker</b> (<code>pg</code>)</summary>

Any command that needs a database gets PostgreSQL 18 in memory: your tests, Prisma migrations, Django tests, psql. Every connection gets its own backend, so locks and transactions behave as they do on a server. It is made for places without Docker, like a coding agent's sandbox.

```sh
npx -y viberaven@1.22.0 pg -- npm test                                # your test suite
npx -y viberaven@1.22.0 pg -- npx prisma migrate dev --name init      # Prisma, shadow database included
npx -y viberaven@1.22.0 pg -- python manage.py test                   # Django creates and drops its test database
npx -y viberaven@1.22.0 pg --sql supabase/schema.sql -- npm test      # load a schema first
npx -y viberaven@1.22.0 pg --supabase -- npm test                     # a local Supabase API on top, with row level security
npx -y viberaven@1.22.0 pg                                            # keep a server up for psql or any client
```

It starts PostgreSQL 18 in memory, sets `DATABASE_URL` for your command, runs it, stops, and exits with your command's exit code. On the same lock test it gives the same results as native PostgreSQL: a row update waits for the holder, a deadlock gives `40P01`, a `SERIALIZABLE` write skew gives `40001`. It listens on 127.0.0.1 on a free port and never touches an existing database. The first run downloads about 36 MB; after that the engine starts in about a second.

Use native PostgreSQL or Docker when you can. Use `viberaven pg` where you can't, such as a coding agent's sandbox. One line in `CLAUDE.md` or `AGENTS.md` is enough:

> If no PostgreSQL is reachable, run tests as `npx -y viberaven@1.22.0 pg -- <command>`.

[Examples, compatibility and limits](./docs/pg.md)

<p align="center"><img src="./assets/card-pg.jpg" alt="Real Postgres without Docker: 887 ms startup. Your tests reach PostgreSQL 18 over 8 connections." width="100%" /></p>

</details>

<details>
<summary><b>Before launch on Supabase and Vercel</b> (<code>check</code>)</summary>

```sh
npx -y viberaven@1.22.0 check
```

`check` reads your migrations, server code and config. It flags a table without row level security, a missing Data API grant, a service role key that reaches the browser, env vars a fresh deploy will miss, and a Stripe webhook that skips the signature check. Each finding names the file and line when it can. `npx -y viberaven@1.22.0 changes` lists dated provider changes (Supabase, Vercel, Stripe, Next.js and others) that touch your repo.

Every result lands in `.viberaven/` as Markdown and JSON, so your agent and your git history can read it.

</details>

<details>
<summary><b>Where you use it</b></summary>

- **Terminal or coding agent.** The commands above.
- **Local Studio.** `npx -y viberaven@1.22.0` opens the Studio in your browser: chat with Claude Code, Codex or Gemini CLI on your repo, the provider board, versions and diffs, **Race test** and **Verify** (under **More**). Pick an access mode (`ask`, `approve` or `full`) and run **Test connection** before chat.
- **Browser or phone.** Sign in at [viberaven.dev/app](https://viberaven.dev/app), connect a public GitHub repo and press **Check now**. Nothing to install.
- **GitHub pull requests.** Install the [VibeRaven PR Check](https://github.com/apps/viberaven-pr-check) app. Each pull request gets a check run and one comment with file and line. Free on public repositories.
- **MCP clients.** `npx -y @viberaven/mcp@1.22.0` runs the local tools over stdio. `https://viberaven.dev/mcp` is the hosted server for ChatGPT, Claude and others: it reads SQL you paste and public GitHub repos, not your local repo.

![VibeRaven local Studio](./assets/studio-3d.png)

</details>

<details>
<summary><b>Proof and engine details</b></summary>

| Frozen-engine check | Result |
| --- | --- |
| PostgreSQL isolation specs | **122/124** |
| Hidden new statement orders | **199/200**, native PostgreSQL 200/200 |
| Hidden real-app interleavings | **1,500/1,500**, native PostgreSQL 1,500/1,500 |
| Byte-equal replays | **80/80** |
| Leaks between sessions | **0** in 60 isolation cases |

`pg` gives the same results as native PostgreSQL 17.12 on the same lock test: a row update waits for the holder, opposite-order locks give `40P01` to one side, and a `SERIALIZABLE` write skew gives `40001` on commit. [Method and limitations](./docs/race.md#frozen-engine-proof)

1. PostgreSQL 18.6 is compiled to WebAssembly (the PGlite project) and pinned.
2. Several real backends run in one Node process, each with its own session and locks.
3. `race` enumerates bounded statement orders against your rule. `pg` puts the same backends on a local port for any client.
4. A failure is recorded with its inputs, so it replays the same way.

</details>

<details>
<summary><b>Packages</b></summary>

One product, a few npm packages. `npx -y viberaven@1.22.0` is all you need.

| Package | What it is | License |
| --- | --- | --- |
| `viberaven` | The `npx` entry; pins the CLI at the same version | MIT |
| `@viberaven/cli` | The CLI and the local Studio | MIT |
| `@viberaven/mcp` | Local tools over MCP stdio | MIT |
| `@viberaven/sessions` | Several PostgreSQL sessions in one process | Apache-2.0, with upstream notices |
| `@viberaven/pg` | The program behind `viberaven pg` | Apache-2.0 |

CLI, MCP and command package: **1.22.0**. Sessions: **0.3.15** and pg: **0.2.0**, exact CLI dependencies.

</details>

<details>
<summary><b>Limitations</b></summary>

- `check` reads repository evidence. It does not show which policies or settings are live in Supabase or Vercel. A clear result is not a security audit, and you decide when to ship.
- `race` covers the SQL, inputs and bounded statement orders you supply. Rules beyond a simple count limit need an explicit [spec](./docs/race.md#explicit-spec). Omitted roles run as `postgres`.
- An incomplete run is not a pass. A replay needs the same migrations, spec, options and runtime.
- `pg` is for tests, agents and local runs, never production. No pgvector, PostGIS or persistence yet, and macOS is not tested yet.
- Cloud Auth, HTTP and external I/O are outside the offline race. Run only SQL you trust; the engine is not a security sandbox.
- No universal PostgreSQL compatibility is claimed, and no advantage over a plain coding agent at finding bugs.

</details>

<details>
<summary><b>Research</b></summary>

[512 public Lovable repositories](https://viberaven.dev/blog/supabase-policies-512-lovable-repos): an October 2026 static-code study of a nonrandom sample of public GitHub Lovable projects with `supabase/migrations`. It describes migration files, not live databases.

</details>

## Contribute

This public repo carries the docs, skills, plugin files and examples. The npm packages hold the executable CLI and engine. Start with [Contributing](./CONTRIBUTING.md).

[Issues](https://github.com/ohad6k/VibeRaven/issues) · [Security](./SECURITY.md) · [Code of conduct](./CODE_OF_CONDUCT.md) · [Changelog](./CHANGELOG.md) · [Third-party notices](./notices/)

CLI and MCP: MIT. `@viberaven/sessions` and `@viberaven/pg`: Apache-2.0, with PostgreSQL and PGlite notices.
