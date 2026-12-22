<p align="center"><a href="https://viberaven.dev"><img src="./assets/logo.png" alt="VibeRaven" width="88" /></a></p>

<h1 align="center">VibeRaven</h1>

<p align="center"><strong>Git for running software.</strong></p>

<p align="center">Replay the same requests on two versions of your app.<br />See which responses changed and which rows each version wrote.</p>

<p align="center">
  <a href="https://viberaven.dev/docs">Docs</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#use-with-your-agent">Use with your agent</a> ·
  <a href="https://www.npmjs.com/package/viberaven">npm</a>
</p>

## Quick start

[Two teammates, one seat](examples/team-seats) · Run a Node.js integration test on PostgreSQL without Docker. Check row-level security, retries and two concurrent writes with one `npm test`.

[See two versions return the same HTTP 200 but save different data](examples/same-response). Or [run your existing Postgres tests](docs/test-with-an-agent.md) and try the [two-worker queue](examples/postgres-queue).

Try the recorded rollout example with Node 24.12+ on your machine. No project or Docker required.

```sh
npx -y viberaven@2.0.2 run --app --example
```

Both versions pass the same eight requests on their own. During a rollout, one version writes `delivery%20delayed` and the other reads it back without decoding it. **112 of 256** ways of routing the requests fail.

The example keeps the first six requests in place and finds a fix by moving one remaining request to the new version. It uses recorded results. It never routes live traffic. [How the rollout preview works](#both-versions-pass-can-the-rollout-fail)

### Compare your own app

```sh
npx -y viberaven@2.0.2 run --app
```

Start in a trusted Git repository with dependencies installed and Node 24.12+. You need a supported PostgreSQL schema or numbered SQL migrations, and a Next.js app or a Node server that reads `PORT` and `DATABASE_URL` or `POSTGRES_URL`. Bind a custom server to `127.0.0.1`. VibeRaven runs your app with your OS permissions.

### The same request twice

A client that loses the response retries. Put the retry in `viberaven.app.json`, next to a different request that must still go through:

```json
{"entry":"server.js","steps":[
  {"method":"POST","path":"/checkout","body":{"cart":"c1","request_id":"r1"},"status":201},
  {"method":"POST","path":"/checkout","body":{"cart":"c1","request_id":"r1"},"status":201},
  {"method":"POST","path":"/checkout","body":{"cart":"c2","request_id":"r2"},"status":201},
  {"path":"/orders","status":200}
]}
```

Commit it, change the code, then compare your last commit with your working copy:

```sh
npx -y viberaven@2.0.2 run --app --check --base HEAD
```

Each version starts from a fresh local database built from its own migrations, so a fix that adds a unique constraint is compared too. Each step shows its HTTP status and the rows it wrote. If step 2 writes rows, the retry ran the action again. If step 3 writes none, the fix also blocks a real second order. Paths, bodies and the ID field are yours; the check only sees the requests you list. A concurrent step runs in one timing, so a race that timing does not hit can still give `MATCH`.

<details>
<summary><b>More commands</b></summary>

- `npx -y viberaven@2.0.2 race --example`: two users at once on a bundled booking example.
- `npx -y viberaven@2.0.2 pg -- npm test`: your test suite on real PostgreSQL 18.
- `npx -y viberaven@2.0.2 check`: repository checks before launch on Supabase and Vercel.
- `npx -y viberaven@2.0.2`: the local Studio in your browser, for you or your coding agent.

`check` runs on Node 20+. `run --app` needs Node 24.12+ and `race` and `pg` need Node 24+. On Windows PowerShell, use `npx.cmd` if the execution policy blocks `npx`.

</details>

## What it finds

- **A rollout that breaks between two passing versions.** `run --app` replays the same requests across both versions and every way one session can move between them, then names the smallest change that passes (Preview).
- **Row permissions.** [Test two poll updates](examples/poll-votes) as a signed-out visitor. Both requests return HTTP 204. Only the open poll should gain a vote.
- **Two users at once.** [Test duplicate credits](examples/credit-once) in two PostgreSQL transactions. A successful command can hide a rollback. Check the commits and the rows that stayed in the database.
- **The same payment twice.** A duplicate credit grant, two first checkouts at once, or a late Stripe webhook that turns a cancelled plan back on.
- **What a change did to your data (Preview).** After your agent's edit, `verify` replays the same requests and names the first response or database row that changed.

<p align="center"><img src="./assets/card-race.jpg" alt="Two buyers try to book the last seat. Of 60 orderings, 12 failed under read committed, 12 under repeatable read and none under serializable." width="100%" /></p>

## Real bugs it caught

| What the user did | What HTTP said | What happened to the data |
| --- | --- | --- |
| Placed a bet, and the client sent the request again | 200 on both calls | Two coupons, and the stake taken from the balance twice |
| Deleted a linked resource | 204 | The row was still there. The delete went to the wrong table |
| Duplicated a product | 201 | The copy lost its weight (`weight_grams` null), which shipping is computed from |

From 36 real bug fixes in public Lovable + Supabase apps. `verify --base --head` (Preview) compared the code before and after each fix, reached a verdict on some of them, and caught these. Some of those runs used verify fixes made during the test. It can't run Edge Functions, Storage or Auth yet.

Fixes merged upstream: [supabase-community/nextjs-subscription-payments#8](https://github.com/supabase-community/nextjs-subscription-payments/pull/8), [octree-labs/octree#452](https://github.com/octree-labs/octree/pull/452), [timgit/pg-boss#1039](https://github.com/timgit/pg-boss/pull/1039), and a contribution to Supabase's RLS testing guide, [supabase/supabase#54021](https://github.com/supabase/supabase/pull/54021): two-session write checks.

## How it works

1. A real PostgreSQL 18 runs in-process on your machine, with no Docker.
2. Your app runs against it with its migrations and data, and the requests it serves are recorded.
3. Change the code, then replay the same requests on both versions, as two users at once or as the same request twice, and compare the responses and rows.

## Use with your agent

For one task, [ask your agent to verify a change](docs/test-with-an-agent.md#ask-an-agent). No project instructions are required.

For a shared setup, review the team's existing instructions and get permission first. Append `--dry-run` to the command below to preview files. Run it without that flag only after reviewing the changes.

| Agent | Setup | What it uses |
| --- | --- | --- |
| Claude Code | `npx -y viberaven@2.0.2 init --agents claude` | `CLAUDE.md` and a project skill |
| Codex | `npx -y viberaven@2.0.2 init --agents codex` | `AGENTS.md` and a project skill |
| Cursor | `npx -y viberaven@2.0.2 init --agents cursor` | `.cursor/rules/` guidance |
| ChatGPT | Add `https://viberaven.dev/mcp` in custom MCP app settings, where available | Hosted guidance and public checks. Cannot run your local app |

### Skills for one problem

Each skill teaches an agent one test. They work in Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot and other agents that read `SKILL.md`.

| Problem | Skill |
| --- | --- |
| Two people booked the last seat, or a balance was spent twice | [`postgres-race-condition-test`](skills/postgres-race-condition-test/SKILL.md) |
| One Stripe event added credits twice | [`stripe-webhook-idempotency-test`](skills/stripe-webhook-idempotency-test/SKILL.md) |
| A canceled customer became active again after a late Stripe event | [`stripe-webhook-event-ordering-test`](skills/stripe-webhook-event-ordering-test/SKILL.md) |
| Database tests need Postgres and there is no Docker | [`postgres-test-without-docker`](skills/postgres-test-without-docker/SKILL.md) |
| An API may return or save something different after a refactor | [`api-regression-diff`](skills/api-regression-diff/SKILL.md) |
| Supabase returns `permission denied` or 42501 | [`supabase-rls-permission-denied`](skills/supabase-rls-permission-denied/SKILL.md) |
| Supabase tables may be missing RLS | [`supabase-rls-check`](skills/supabase-rls-check/SKILL.md) |
| A Supabase migration is ready to push | [`supabase-migration-safety`](skills/supabase-migration-safety/SKILL.md) |

Add one with its name, or leave out `--skill` to add them all:

```sh
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill postgres-race-condition-test
```

The skills run on your computer. They ask before they download a package or change a file.

For local MCP tools, use `npx -y @viberaven/mcp@2.0.2` as a stdio server. Share only the approved project folder and [test local execution](docs/mcp.md#local-mcp-server). Client setup and verification limits are in the [agent hub](https://github.com/ohad6k/VibeRaven/blob/main/AGENTS-HUB.md). Repository manifests do not establish marketplace acceptance. ChatGPT's hosted connection is separate from local CLI control.

## More

<details>
<summary><b>Start with your project</b> (<code>run --plan</code>)</summary>

```sh
viberaven run --plan
viberaven run
```

The first command lists candidate workflows from filenames and SQL text. It does not run the app or execute SQL. The second starts a local replay for trusted code and SQL. It also reads these optional project files.

| Input | What you get |
| --- | --- |
| A supported generated column | Compare integer formulas with the same SQL layout at HEAD. A difference includes an example input and both computed values. |
| A final migration consisting of one supported column rename | Rehearse old and new writers on a one-row model. Use `viberaven replay rename.sql` to review the model and `viberaven splice rename.sql` to evaluate a bridge. |
| `viberaven.queries.json` | Compare fixed query paths and reuse work. Add `--benchmark` for all controls. |
| `viberaven.vrcase.json` | Reconcile supplied events. Inspect the next observation or proposed repair using `viberaven reconcile viberaven.vrcase.json --json`. No repair is applied. |
| `viberaven.rule.sql` or `viberaven.race.json` | Check reviewed data or concurrency rules. For Supabase migrations, preview a GitHub workflow with `viberaven init --ci --gate --dry-run`. |

An OBSERVED result describes what ran and cannot approve a change. Missing evidence can give INCONCLUSIVE. A formula comparison describes source declarations under the supported arithmetic model. Rename rehearsals model serial writes to one row. Neither predicts real traffic. Running the installed Node app or a batch of Node edits requires explicit app mode.

</details>

<details>
<summary><b>Replay 200 changes in one command</b> (<code>run --example --benchmark</code>)</summary>

```sh
npx -y viberaven@2.0.2 run --example --benchmark
```

This local benchmark needs Node 24.12+ and no project. It replays captured PostgreSQL statements from 200 controlled edits to [Domain Locker's tag repository](https://github.com/lissy93/domain-locker/blob/9236db70f8928176ecbf8230f4ff4e8901b03f98/src/server/db/repos/tags.ts), plus the original. Five actions per version. The engine runs 95 distinct overwrites and 61 reads for the 1,005 steps. The earlier path-sharing algorithm executes 328. These counts exclude validation, transaction control and setup. A qualifying write replaces every mutable value on one fixed key, so its result can be reused even when histories disagree. Every earlier observation and rule failure stays visible. The benchmark replays all 201 paths without sharing in the same disposable database and compares every step. Timings cover SQL replay only. These are generated edits to one component.

</details>

<details>
<summary><b>Compare your changes</b> (<code>viberaven.variants.json</code>)</summary>

For an installed, trusted Node app, put this array in `viberaven.variants.json`. References resolve locally. A `files` overlay supplies complete UTF-8 contents, or null to delete a file.

```json
[{"name":"last-commit","ref":"HEAD"},{"name":"another-edit","files":{"rate.json":"2"}}]
```

Run `viberaven run --app --variants viberaven.variants.json --json`. Edit the example to use your real paths. The baseline is your working tree. By default each version starts a separate Node server with the same SQL and HTTP steps. VibeRaven reuses one database setup and verifies row and sequence restoration between servers. Only use deterministic, trusted apps without background writes, startup writes, external side effects or runtime schema changes. Dependencies, schema and checks must stay fixed. This batch path excludes Next.js and Supabase emulation.

#### Preview · share work between Express versions

For deterministic CommonJS Express APIs that use pg.Pool, set `"execution": "shared-express"` in the existing `viberaven.app.json`. Provide `viberaven.variants.json` as above. Run the base and all variants against the same HTTP contract, with full controls, in one command.

```sh
viberaven run --app --benchmark
```

Each version runs in its own JavaScript context, with shared installed Express, cors and body-parser libraries. Node parses requests in memory. The adapter intercepts listen and pg.Pool.query. Only trust local code. This is not a sandbox. Use a single listener, local JS modules, plain tables, sequential parameterized CRUD, deterministic rules and no outside effects. Startup writes, live network clients, Next.js, background jobs and arbitrary dependencies are outside this preview. Create the pool with `new Pool({ connectionString: process.env.DATABASE_URL })`; other pool options and packages such as dotenv or morgan are refused. Mixed routing also refuses reads that are neither unique nor ordered by primary key.

The engine suspends handlers at SQL calls. It can share reads across different read orders and branch on writes. For suitable integer-key tables it also reuses fixed overwrites after the histories diverge. A later uncached query can require materializing a deferred write. The report counts that work. HTTP observations include status, payload, content type, redirect and the logical database state after each request. Intermediate changes inside a single request can be missed.

The benchmark repeats each version with no SQL sharing from the restored seed in the same database and HTTP adapter. Its timing comparison excludes setup. For fewer controls use `run --app --variants viberaven.variants.json --controls 2`. Remove the execution field to return to the default server runner.

#### Both versions pass. Can the rollout fail?

```sh
viberaven run --app --example
```

This recomputes a routing decision from a recorded eight-request PERN experiment. A controlled change encoded text on write and decoded it on read. Both versions passed alone. An old reader could show encoded text after a new writer. The example uses recorded transitions and requires no server. Try a rollback with six requests already committed.

```sh
viberaven run --app --example --prefer base,base,base,base,v1,base,base,base --past 6
```

For a trusted installed Express project, add `"mixVersions": true` alongside `"execution": "shared-express"` in `viberaven.app.json`. Set 2–16 ordered HTTP steps with meaningful checks and use `viberaven.variants.json` for changes. Use compatible source revisions with the same dependencies, schema and request contract. Run from the Git root and keep the report private.

```sh
viberaven run --app --benchmark --json > ../routes.json
viberaven run --app --routing ../routes.json
```

Live comparison returns exit 1 on BLOCK or DIFFERENCE and 2 on INCONCLUSIVE. Offline planning uses only the supplied evidence. Use `--prefer` with one comma-separated version per request and `--past` for the immutable prefix. It returns 0 for a match or feasible reroute, 1 when no completion passes, 2 for invalid input. It changes no traffic. For the tested sequence, a small decision table keeps every passing route and a separate calculation minimizes same-version links. The graph uses fresh stateless handlers, one plain scalar table with an integer primary key, sequential restricted CRUD and a persistent local database within each history. It stops on unsupported behavior or an exploration limit. Validate proposed changes against real traffic and provider semantics separately.

#### Check combinations of edits

In shared-express mode, you can also give `viberaven.variants.json` a set of up to ten independent literal JS edits instead of a list of complete variants. Each anchor must occur once in the original UTF-8 source. Overlapping edits are rejected. For example, with two existing source files:

```json
{
  "format": "viberaven-combinations/1",
  "edits": [
    {"name":"trim","file":"create.js","from":"name: raw","to":"name: raw.trim()"},
    {"name":"case","file":"lookup.js","from":"key: value","to":"key: value.toLowerCase()"}
  ]
}
```

Run `viberaven run --app --benchmark --json`. The engine checks all subsets, including the original. It identifies the smallest failing groups by inclusion and every largest group that satisfies the declared checks. A passing group can still change behavior. Inspect differences before using it. No source files are merged or edited.

Optional `"moduleMemory": true` in viberaven.app.json stores only hashed module lookup paths under .viberaven. Every representative runs again. Every observed module and earlier missing lookup candidate must have identical contents or absence in a proposed follower. Unexpected inputs split the group. The plan never stores a verdict or application data. Shared code assumes trusted deterministic modules whose only local source access is the provided CommonJS loader. All controls run independently in the same adapter. Shared application starts and SQL executions exclude the validation pass.

For parameterized PostgreSQL statements from a query builder, create `viberaven.queries.json` and run `viberaven run --variants viberaven.queries.json --json`. Example for a public table called items with id and label columns.

```json
{
  "format":"viberaven-queries/1",
  "base":[{"sql":"select * from \"items\" where \"id\" = $1","parameters":[1]}],
  "variants":[{"name":"rename","steps":[{"sql":"update \"items\" set \"label\" = $1 where \"id\" = $2 returning *","parameters":["New",1]}]}]
}
```

Use trusted, deterministic, fixed traces with 1–16 steps of equal length, 1–512 edits, ordinary public tables with primary keys, no triggers or row policies. Inert SERIAL defaults are allowed for eligible fixed-key overwrites. Other paths require a sequence-free schema and use common prefixes and identical continuations. Use simple or quoted identifiers, equality filters joined by AND, scalar parameters and the SELECT or UPDATE forms shown. SQL replay checks result multisets, public rows and an optional deterministic `viberaven_violations` view at every step. It excludes result ordering, application branches, timing and concurrency. Keep manifests private. They can contain code and data.

Both paths check the base and last change separately by default. Choose `--controls N` to sample more or `--benchmark` for all versions. SQL controls use unshared paths in the same engine. Default HTTP controls start fresh databases. The shared-express preview uses rolled-back database branches. Exit 0 means matching observations, 1 a difference or failed check, 2 incomplete evidence. A difference can be intentional. The bundled benchmark exits 0 when it reproduces the expected differences with full parity. The smallest distinguishing observation set summarizes results. Always replay the entire sequence.

In an interactive session, `viberaven run --app --autosave` saves a private plaintext fork checkpoint before explicit fork, rewind and quit commands. It does not recover a crash or an interrupted session.

</details>

<details>
<summary><b>Try a change</b></summary>

1. Open the two printed URLs. Edit files in the temporary **Fork** directory. Your original source stays in place.
2. Type `restart` to reload the fork with its current data. Type `diff` to replay HTTP requests against both branches. POST steps can change both local databases.
3. Type `save draft` to keep a private checkpoint. Use `rewind` to return to the fork point or `rewind draft` to load the saved code and data. Use `fork` to replace the fork from the current base. Save wanted edits before replacing a branch.
4. Type `merge reviewed` to try a three-way merge in a third local app. It exports a checkpoint if declared checks pass. It leaves Git and both live branches intact. Conflicting edits to the same file or row, schema changes and unrelated snapshots require manual review.
5. Type `quit` to dispose of the session. Reopen a saved point with `viberaven run --app --restore draft`.

</details>

<details>
<summary><b>Compare your working tree with HEAD</b></summary>

```sh
npx -y viberaven@2.0.2 run --app --check --base HEAD --probe /api/items --json
```

Use `--check` without a base for a repeatability check. The default probe is GET /. For a project-specific contract, commit a `viberaven.app.json` such as the following and omit `--probe`.

```json
{
  "entry": "server.js",
  "steps": [
    { "method": "POST", "path": "/items", "body": { "name": "Draft" }, "status": 201 },
    { "path": "/items", "contains": "Draft" }
  ]
}
```

Use `"entry": "next"` for Next.js. A step expects status 200 by default. The default comparison includes exact body bytes, content type, redirect location and database fingerprints after each step. For dynamic HTML, explicitly add `"compare": "contains"` alongside an expected string. Only the text assertion and response metadata count for HTTP parity in that mode. Raw body hashes and `sameBytes` remain in JSON.

On a page that repeats messages in a sidebar, check something unique to the inbox, such as `"contains": "href=\"/f/inbox/1\""`. To scope the check to a literal response region, add `"within": ["<main>", "</main>"]`. Both markers must occur exactly once and in order. Missing or ambiguous markers make the observation inconclusive. This checks response bytes before client-side rendering. A match applies to these observations only. Exit 0 means matched, 1 means a difference or failed rule, 2 means incomplete evidence.

The app mode covers public tables with primary keys, supported sequences, up to 50,000 rows and 48 MiB of regular source. Git-tracked files and nonignored new files are included. Common environment files, links, generated directories and dependency trees are excluded or rejected. Checkpoints in `.viberaven-points` contain **plaintext source and data**. Keep them private. Keep the same Node version, dependency manifests and installed dependencies. External effects, process memory and live provider accounts are outside rewind. Ordinary Node client connections are limited to loopback as a precaution. This is not an OS sandbox. Use local test data only.

Studio → Timeline → Compare a running app with HEAD runs a one-shot comparison. Agents can use `viberaven_verify_compare` with `{"mode":"app","trusted":true}` after the user authorizes executing the installed app. For database history and supported workflow checks, run `viberaven run`. Try `viberaven run --example` without a project.

#### Start from a real project

- **Run.** Discover numbered PostgreSQL migrations in supported Prisma, Drizzle, Supabase or conventional SQL folders, or a standalone schema. Replay working SQL once in file order and inspect up to eight logical database fingerprints. Detected workflows include a reviewed SQL view in `viberaven.rule.sql`, a local concurrency spec, supported subscription checkout code, and `verify.recipe.json` for committed application revisions. Use `--base main --head HEAD` for an explicit checkout or recipe comparison.
- **Branch.** Use `viberaven run --live`, connect your own local app to the printed URL, then type `branch experiment`. Use `--at 3` to stop after the third migration. Live sessions and historical runs do not execute the optional application and race adapters. A rule file must work at the selected revision.
- **Check the calculation.** `viberaven run --benchmark` also rebuilds each sampled SQL prefix in a fresh Postgres process and compares exact C4 fingerprints. It reports file counts and wall times for the history step. Rows using the clock or random defaults can legitimately differ. Divergence stays inconclusive. Checkpoints are samples of ordered SQL files, not historical Git commits.
- **Check a merge.** The pull request check below evaluates your reviewed rule against a real Git merge. A data-branch preview is available independently in a live session.

#### Restore committed code with test data

```sh
viberaven run --live --code
```

At a trusted Git root the session stages regular files from HEAD in a temporary directory and prints its path. Use the app to write local data, then type `commit Before billing change`, followed by `checkpoint before.vrstate`. Type `quit` to close the session.

```sh
viberaven run --restore before.vrstate --live
```

This extracts the pinned revision again, restores the committed timeline and checks its fingerprint and optional SQL rule before exposing a local connection. Your working files stay untouched. Use `viberaven run --save initial.vrstate` to capture initial data without starting an interactive session. Checkpoints contain plaintext test data, local history and a Git reference. Keep them private and retain the Git commit. The checksum cannot establish trust. Only restore your own trusted files.

Code checkpoints exclude uncommitted files, dependencies, symlinks, submodules, external services and process memory. They do not install dependencies or start your web server. Restore checks the SQL view only. Run concurrency or application checks separately when needed. The standard project run executes SQL and may execute matching project code, so use a trusted checkout and local test integrations.

**Read the result.** OBSERVED indicates a history or inferred behavior without a reviewed passing rule. MATCH applies only to the reported checks. BLOCK means a rule failed, DIFFERENCE means application behavior changed, and INCONCLUSIVE means evidence was incomplete. A CLI exit of 0 can mean OBSERVED. For enforcement use the dedicated gate.

#### Try the running checkout

VibeRaven gives AI-built apps production context and checks across Supabase, Vercel, Stripe and the other providers they use, read from the repo, locally, before launch and after a change.

</details>

<details>
<summary><b>Two users at once</b> (<code>race</code>)</summary>

`race` tests your app’s database with two users at once, on real PostgreSQL, without Docker, and replays exactly what broke. It runs on `@viberaven/sessions`: several real PostgreSQL 18.6 sessions in one PGlite WebAssembly instance.

```sh
npx -y viberaven@2.0.2 race --example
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

122 of 124 PostgreSQL isolation specs; hidden tests: 199/200 new orders and 1,500/1,500 real-app interleavings, with native PostgreSQL at 100% through the same judge; 80/80 exact replays; 0 leaks between sessions in 60 isolation cases. [Method and limitations](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md#frozen-engine-proof).

[Engine](https://viberaven.dev/engine) · [Race reference](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md)

In that first broken order, A inserts, B inserts, A commits, B commits. The
command writes the example in `.viberaven/race-example`, runs it and its exact
replay, then prints one next command to test the bundled guard-row fix.
It works in an empty folder and preserves your repository's migrations.

**In your repo**

In your repo, for you or your coding agent:

1. Run `npx -y viberaven@2.0.2 check` to find repository risks before launch.
2. Write `viberaven.race.json` for the rule you changed: setup, two requests and the SQL that must stay true. Run `npx -y viberaven@2.0.2 race` to find what breaks when two users act at once. Start from the [spec template](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md#explicit-spec).
3. Fix, run `race` again, and replay the reported order to confirm. Keep the test in the repo. Exit 0: no enumerated order breaks the rule. Exit 1: a broken order. Exit 2: incomplete, with the cause. Review generated assumptions and role/claims.

`race` is a free preview and needs Node 24+ with JSPI; the CLI enables
the flag itself. `npx -y viberaven@2.0.2 check` is the free repository check (Node 20+).
`npx -y viberaven@2.0.2` opens the local Studio. On Windows PowerShell, use `npx.cmd` if
execution policy blocks `npx`.

**How race works**

1. Read `supabase/migrations` verbatim into a fresh pinned database image.
2. Generate a supported count-limit candidate or load your explicit test spec.
3. Run two independent PostgreSQL sessions inside one PGlite WebAssembly instance.
4. Enumerate bounded statement issue orders and record invariant failures and waits.
5. Replay a selected prefix with the same inputs and verify its failure record bytes.

The synthetic example breaks in 24/60 orders and its selected replay is
byte-identical. The bundled guard-row fix completes 60 orders with zero broken
invariants and real waits in 36 orders. These are offline database scenarios,
not production incidents or whole-app certification. Repeat the
[small test](https://github.com/ohad6k/VibeRaven/tree/main/examples/race-capacity);
read the [method and limits](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md).

</details>

<details>
<summary><b>Two successful checkouts, one extra customer</b> (<code>verify --example</code>)</summary>

With Node 24.12+ and a build containing this preview, run `viberaven verify --example`. Two calls return the stored ID while the local customer model creates an extra record. No provider account or live payment is involved. Add `--benchmark` to check shared execution against a full run.

Use `viberaven verify --checkout` in a trusted compatible Supabase subscription template to compare the last two commits. See `viberaven verify --help` for details.

</details>

<details>
<summary><b>Replay an app workflow after an edit</b> (<code>verify</code>)</summary>

<p align="center"><img src="./assets/card-verify.jpg" alt="At the first POST /api/items, the replay returns blue mug instead of Blue Mug. The saved row changes too." width="100%" /></p>

Start the app on disposable local PostgreSQL and write the requests you want to
check in `viberaven.verify.json`. Record once with `viberaven verify record`, reset
the database, then run `viberaven verify` after your agent's edit. Each replay
compares the selected HTTP responses and database state. Open **Studio → Explore flows →
Verify** to see the latest local receipt and its first difference.
[Example and commands](https://www.npmjs.com/package/@viberaven/cli#check-an-edit-against-a-recorded-run-preview)

</details>

<details>
<summary><b>PostgreSQL integration tests without Docker</b> (<code>pg</code>)</summary>

<p align="center"><img src="./assets/card-pg.jpg" alt="Connection B waits for connection A to release its lock." width="100%" /></p>

Use Node 24+ to run your existing tests against an embedded Postgres instance.

```sh
npx -y viberaven@2.0.2 pg -- npm test
```

VibeRaven starts an ephemeral PostgreSQL 18 database on a free port on `127.0.0.1`, sets `DATABASE_URL` for the command and stops when it exits. Each connection gets its own backend in one WebAssembly process. This lets you test connection pools, row locks, deadlocks and serializable transactions. Your suite needs to create its tables. Check that it uses the supplied URL before running migrations. A hardcoded connection can still reach a shared database. Other names, such as `DIRECT_URL` and `POSTGRES_URL`, keep their values and can still reach your real database. [Check them first](./docs/pg.md#other-database-variables-keep-their-values).

**Test Supabase row level security (RLS) over REST**

```sh
npx -y viberaven@2.0.2 pg --supabase -- npm test
```

This loads timestamped SQL files from `supabase/migrations` and serves a local subset of the PostgREST API. The test receives `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. For example, check that a visitor can see published items while a server using the service role can also see drafts. Use the full Supabase stack for Auth, Storage or Edge Functions.

[PostgreSQL examples and limits](./docs/pg.md) · [Vitest row locks](./docs/pg.md#can-another-connection-claim-a-locked-row) · [Test RAG retrieval with pgvector and row-level security](./examples/workspace-search)

</details>

<details>
<summary><b>Local Studio</b></summary>

Run `npx -y viberaven@2.0.2` in your project folder. Choose **Connect an agent**, select Codex, Claude Code or Gemini, then run **Test connection**. Review your access mode before sending a request. You can also check the project without an agent.

![VibeRaven 2.0 Studio with the Box Office sample project and the agent connection step](./assets/studio-3d.png)

Open **Findings** to review a check, **Race** to replay a booking conflict, or **Releases** to compare versions. **More options** shows the project’s services and local actions.

Local checks stay free. When a hosted allowance runs out, Studio or your agent shows the next step. Only you can approve payment. Resume the same task after upgrading so VibeRaven can check access again.

</details>

<details>
<summary><b>Packages</b></summary>

| Package | Purpose | License |
| --- | --- | --- |
| [`viberaven`](https://www.npmjs.com/package/viberaven) | The `npx` entry; pins the CLI at the same version | MIT |
| [`@viberaven/cli`](https://www.npmjs.com/package/@viberaven/cli) | Studio, repository checks and preview race command | MIT |
| [`@viberaven/mcp`](https://www.npmjs.com/package/@viberaven/mcp) | Local repository tools over MCP stdio | MIT |
| [`@viberaven/sessions`](https://www.npmjs.com/package/@viberaven/sessions) | Independent PostgreSQL sessions and scheduling API | Apache-2.0, with upstream notices |
| [`@viberaven/pg`](https://www.npmjs.com/package/@viberaven/pg) | `viberaven pg`: real PostgreSQL 18 for tests and agents, one backend per connection | Apache-2.0 |

CLI, MCP and command package: **2.0.2**. Sessions: **0.3.15** and pg: **0.2.3**, exact CLI dependencies. If it was omitted, see the [runtime installation notes](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md#run-in-your-repository).

</details>

<details>
<summary><b>Limitations</b></summary>

- `check` reads repository evidence. It does not establish which policies or settings are live in Supabase or Vercel. A clear result is not a production-readiness certification or a security audit.
- `race` covers supplied SQL, inputs and enumerated statement orders. Complex business rules need explicit specs; review generated assumptions and role/claims. Omitted roles run as `postgres`.
- An incomplete run is not a pass. Replay needs the same migrations, spec, options, runtime and deterministic inputs.
- Cloud Auth, HTTP flows, external I/O and nontransactional effects are outside the offline test. Run only SQL you trust; the runtime is not a security sandbox.
- Selected tests do not establish universal PostgreSQL or extension compatibility, or better bug finding than a plain coding agent.

</details>

## Contribute and report

[Changelog](./CHANGELOG.md) · [MCP guide](./docs/mcp.md) · [PostgreSQL guide](./docs/pg.md)

This public repository is a curated distribution of docs, skills, plugin metadata and examples. The npm packages contain the executable CLI and engine. See [Contributing](https://github.com/ohad6k/VibeRaven/blob/main/CONTRIBUTING.md) for the repository map and reproduction requirements.

[Issues](https://github.com/ohad6k/VibeRaven/issues) · [Security reporting](https://github.com/ohad6k/VibeRaven/blob/main/SECURITY.md) · [Code of conduct](https://github.com/ohad6k/VibeRaven/blob/main/CODE_OF_CONDUCT.md) · [MIT license](https://github.com/ohad6k/VibeRaven/blob/main/LICENSE)

## Third-party notices

Each npm package includes `THIRD_PARTY_NOTICES` with the licenses and attributions
for its bundled libraries. The [package notices](https://github.com/ohad6k/VibeRaven/tree/main/notices) include the engine, CLI, MCP and command wrapper.

<sub>Git is a trademark of Software Freedom Conservancy. VibeRaven is not affiliated with the Git project.</sub>
