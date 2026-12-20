# VibeRaven MCP

VibeRaven 2.0 is Git for running software: it forks an app with its Postgres data, replays requests and rewinds code and rows together. That runs on the person's computer from the npm package (`npx -y viberaven@2.0.2 run --app --example` needs no project; see [CLI reference: run](https://viberaven.dev/docs/cli#run)). The hosted server below cannot run local code. Its tools check supplied SQL and public migrations and return published guidance.

If you already have migration SQL, call `check_supabase_migrations` with the SQL text or named file contents. For a public GitHub URL, call `check_github_repo` with the URL and the revision if supplied. For a Supabase RLS or Data API grants question without SQL, call `provider_playbook` with `provider: "supabase"` and the topic. These hosted calls need no account or provider credentials.

Read the finding, location and scope. If a check returns `user_next_step` with a report link, share that action with the result so the person can open the same check and save it for re-checking. A hosted follow-up works with the authorized SQL or the finding ID and needs no local setup. For a dated change that needs checkout evidence, use the pinned command in the response. Keep provider dates, source links and rollout conditions together when reporting a result. The user decides when to ship.

To run a first public repository check in your browser, open the [public migration checker](https://viberaven.dev/check?public=1&src=mcp_docs), paste the repository URL and run the check. No account required.

The launch checklist's optional repo scan is `npx -y viberaven@2.0.2 check --json`. Use it only in the matching checkout. It returns a JSON verdict and can write a local `.viberaven/` report directory.

A complete, clean migration check on a public repo or a passing guided repair can return a single
optional offer as the final text line and in `structuredContent.footprint`. Relay the line, keep
the report URL with the evidence, and ask before adding any workflow or agent rule. The offer
starts with `npx -y viberaven@2.0.2 check` in the authorized checkout. Its `guide` explains the check
or the first finding. The hosted tool does not write into the repo or commit anything.

## Hosted MCP server

### Call from a terminal without configuring an MCP client

For a first pass on a public repository or supplied migration SQL, a coding agent with a terminal can call this hosted server directly. No repository clone or package installation is needed. This is the existing server's stateless HTTP interface; ordinary MCP clients can use the connection instructions below.

#### Check the migrations in a public GitHub repository

Replace `OWNER/REPO` with the public repository from your task:

```bash
curl --silent --show-error --fail-with-body --max-time 20 \
  https://viberaven.dev/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data-binary '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"check_github_repo","arguments":{"repo":"OWNER/REPO"}}}'
```

To inspect a selected commit rather than the repository's current default branch, add `"ref":"COMMIT_SHA"` beside `repo`. Read `result.structuredContent.repository.commit` to see the commit actually inspected. Each finding lists its file and line. The report URL is available in structured output. It reads public migration files, not private files or the deployed database.

#### Check SQL you already have

This runnable example supplies one public sample table with RLS missing:

```bash
curl --silent --show-error --fail-with-body --max-time 20 \
  https://viberaven.dev/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data-binary '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"check_supabase_migrations","arguments":{"sql":"create table public.notes (id bigint primary key, user_id uuid not null, body text);"}}}'
```

The hosted SQL option sends the supplied SQL to VibeRaven for static analysis. Use redacted migration text; the server processes it in memory and does not store or log the SQL. To send an existing JSON request file, use `--data-binary @request.json`. In PowerShell, call `curl.exe` with that request file to avoid the `curl` alias and shell quoting differences.

#### Use the result and recheck the changed version

Read the JSON response before reporting a verdict. HTTP 200 means the server handled the request. A top-level `error` signals a protocol failure, and `result.isError: true` signals a tool failure.

- If `result.structuredContent.input_required` is present, use its `field` and `next_step`. Ask for the public GitHub URL if it is missing, then retry with that URL as `repo` and the requested `ref` if supplied. The example shows the shape of the arguments.
- If `result.structuredContent.repository_status` is present, relay its status and `next_step`. For `ref_not_found`, confirm the branch, tag or commit with the user before checking again.

For a successful check, read `result.structuredContent.findings` and the coverage fields. `findings_not_listed`, `repository.files_not_read` or `repository.tree_truncated` indicate incomplete coverage. Do not treat an incomplete review as evidence that an earlier finding disappeared.

Review the findings against the intended access model, make the permitted source changes, then recheck the updated SQL or new Git commit. Preserve the inspected commit when sharing the result. No reported findings covers these static rules and the inputs actually read; verify migration application and user access separately. The static checks do not apply fixes or execute SQL. The race tool executes the supplied SQL only inside a fresh offline test engine.

#### Run a two-user race test with sample SQL

[Can a retry credit an account twice?](https://github.com/ohad6k/VibeRaven/tree/main/examples/credit-once) Compare the original, repair, distinct event and empty write. Check which requests committed. In CLI 2.0.2, a rule can hold even when both transactions roll back. A duplicate check alone can also pass when nothing was written. Test the expected effect and a different event.

Both requests try to claim slot 1. The primary key and `ON CONFLICT DO NOTHING` keep the number of claims at most one. The invariant also permits the empty starting state. This example runs on offline PostgreSQL and needs no checkout or database connection.

```bash
curl --silent --show-error --fail-with-body --max-time 100 \
  https://viberaven.dev/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  --data-binary '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"race_two_users","arguments":{"sql":"create table public.claims (slot integer primary key);","spec":{"format":1,"rule":"At most one claim persists for slot 1","setup":"","requests":[{"statements":["insert into public.claims values (1) on conflict do nothing"]},{"statements":["insert into public.claims values (1) on conflict do nothing"]}],"invariant":"select count(*) <= 1 from public.claims where slot = 1","evidence":"select slot from public.claims where slot = 1"}}}}'
```

Read `result.structuredContent.status`, `complete`, `ordersTried` and `ordersTotal`. For a complete run of the preceding example, expect `no_break`, a positive count and an empty `brokenOrders` list. Treat `incomplete` as unresolved. These outcomes cover only the supplied SQL, rule and orders tested.

For your own booking rule on a public repo, use the repo URL, an immutable commit and a synthetic [race spec](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md). After fixing the transaction, use the same spec at the new commit. If you need the full trace from a checkout you already have, run `npx -y viberaven@2.0.2 race --spec viberaven.race.json` in that checkout.

### Server and tools

- URL: https://viberaven.dev/mcp
- Transport: streamable HTTP. Each request stands alone; there are no sessions.
- Authentication: none. No sign-in and no API key.
- For migration checks, give the person the `user_next_step` link with the verdict. The link opens the checked public revision or the browser SQL checker for supplied SQL. Where configured, project checks can create a 24-hour unlisted summary. Guidance tools are read-only, except `search_guides`: a call that matches a guide can create the same unlisted summary, so it is not marked read-only. A passing migration repair check can create an unlisted summary Proof Record. `connect_repo` starts sign-in only when a known private repo needs it.
- Read the hosted server name and deployed version in `initialize`. A local npm version or registry entry can differ.
- MCP registry name: `io.github.ohad6k/viberaven-guides`

It returns published guidance; `check_supabase_migrations` analyzes the SQL you supply, and `check_github_repo` reads the public migration files of the repository you name. It cannot access your local or private files, database, dashboards or provider accounts. Migration-check results are static analyses. Race results cover the supplied SQL test and completed orders. Neither verifies the deployed app.

Guide and static-check requests retain bounded metadata: method, tool, client name/version, HTTP or protocol outcome, duration, provider/topic/result categories and counts, and optional caller-declared journey, test and outcome fields. Race calls record the door and outcome counts. Both can record a recognized connection tag, country and coarse network organization. No tool logs or stores raw arguments, prompts, SQL, result contents or IP addresses. Vercel keeps its standard infrastructure request logs.

Use `tools/list` for the current tool names and schemas.

- `race_two_users`: test two or three users at once on real PostgreSQL 18.6 with supplied migrations, SQL actors, a boolean assertion and an evidence query. Public GitHub sources require an immutable commit. Returns bounded order counts, the broken execution, final rows, replay token and fix hint. Runs offline with inert service fixtures, up to 240 orders and 90 seconds; capped results are incomplete. No account required. Routes: `/mcp` (ChatGPT), `/mcp/lovable`, `/mcp/claude`. A passing check of a supplied migration repair can return a seven-day Proof Record with the verdict and coverage. The record omits the SQL.

- `explain_finding`: give it a VibeRaven finding id such as `rls_disabled`, and it returns what the rule detects in repository files, why it matters, how to fix it and what it does not check, quoted from viberaven.dev with a source link for each part.
- `search_guides`: searches the launch guides published on viberaven.dev by keyword and returns up to 5 matches, each with its title, URL and short answer.
- `launch_checklist`: returns the manual pre-launch checklist published on viberaven.dev for a Lovable + Supabase app (`lovable-supabase`) or a Next.js + Supabase app on Vercel (`nextjs-supabase-vercel`), with its sources and the one optional local VibeRaven step.
- `check_supabase_migrations`: give it the text of one or more Supabase migration files (up to 200 KB), and it runs the VibeRaven CLI's SQL rules on that text: tables without RLS, RLS with no policies, `using (true)` read and write policies, security definer functions callable by anon or signed-in users, and the October 30, 2026 Data API grant gaps (`data_api_grant_missing`, `data_api_grant_without_rls`). It returns each finding with file, line, a one-line fix and guidance for checking the matching local repository. Supported repairs also return corrected SQL and a race spec. Pass both unchanged to `race_two_users` to check the repair offline. It is a static read of the text passed, not your live database. The text is processed in memory, not stored and not logged.
- `check_github_repo`: give it a public GitHub repository (`https://github.com/owner/name` or `owner/name`), and it reads the `supabase/migrations/*.sql` files at one commit (up to 50 files, 200 KB) and runs the same SQL rules, with a report link for that revision. If you already know the repo is private, pass `visibility: "private"` to get local continuation guidance. GitHub's public 404 does not identify private repos.
- `connect_repo`: call with `{"visibility":"private"}` only when the person needs to sign in to continue a known private repo check. Relay the verification sentence and wait for the person to confirm. If the authorized local checkout is already open, check it directly.
- `request_report_action`: for a requested repository connection or Pro checkout, pass the report ID and `approve` or `pro`. Give the person the returned link. For a private repository approval, specify the known owner/name.
- `connect_status`: pass `poll_id` from `connect_repo` after the person confirms. The tool returns only `pending`, `connected` or `expired`. After `connected`, continue the original check at the requested revision in the authorized local checkout, or open Studio on the computer with that checkout. Sign-in does not grant the hosted checker private GitHub access.
- `recent_provider_changes`: before you answer a provider error or update a deployment, it returns dated provider changes, the documented error or symptom, fix guidance and the official sources. Filter with `provider` (`clerk`, `lovable`, `nextjs`, `railway`, `supabase` or `vercel`), `query` (redacted error text or keywords) and `limit` (1 to 8, default 5). It is guidance only: it does not read your repo or check what is deployed.
- `provider_playbook`: before you build a feature that touches a provider, give it a provider id and it returns the versioned playbook: setup steps, gotchas, dated changes, integration seams and the repo checks that apply, with official sources. The one pack today is `supabase`; another id returns the list of packs. It is guidance only: it does not connect to the provider or check that the feature works.

To connect, give your client the URL https://viberaven.dev/mcp as a remote MCP server. Pick no authentication if the client asks. See [ChatGPT setup](https://viberaven.dev/docs/mcp#chatgpt) for the Plugins and legacy Apps routes. Claude custom connectors use the same server URL.

Claude Code:

```bash
claude mcp add --transport http viberaven-guides https://viberaven.dev/mcp
```

Codex, with one command:

```bash
codex mcp add viberaven-guides --url https://viberaven.dev/mcp
```

Or in `~/.codex/config.toml`:

```toml
[mcp_servers.viberaven-guides]
url = "https://viberaven.dev/mcp"
```

Gemini CLI:

```bash
gemini mcp add --transport http viberaven-guides https://viberaven.dev/mcp
```

Antigravity, in `~/.gemini/config/mcp_config.json` (all projects) or `.agents/mcp_config.json` (one workspace):

```json
{ "mcpServers": { "viberaven-guides": { "serverUrl": "https://viberaven.dev/mcp" } } }
```

### Grok Build and Cursor

[Open the installer in the editor](https://cursor.com/install-mcp?name=viberaven-guides&config=eyJ1cmwiOiJodHRwczovL3ZpYmVyYXZlbi5kZXYvbWNwP3NyYz1jdXJzb3IifQ%3D%3D) or add the server to the project’s `.cursor/mcp.json`.

```json
{ "mcpServers": { "viberaven-guides": { "url": "https://viberaven.dev/mcp?src=cursor" } } }
```

Run the following command from your repo root in the Grok Build terminal. It saves the connection in `.grok/config.toml`.

```bash
grok mcp add --scope project --transport http viberaven-guides "https://viberaven.dev/mcp?src=cursor"
```

Open a signed-in agent session and ask it to check a public GitHub repository at the revision you give it.

VS Code, in `.vscode/mcp.json`:

```json
{ "servers": { "viberaven-guides": { "type": "http", "url": "https://viberaven.dev/mcp" } } }
```

The registry lists it as this remote entry:

```json
{ "type": "streamable-http", "url": "https://viberaven.dev/mcp" }
```

## Local MCP server

The local MCP server needs a workspace. A successful `tools/list` only confirms discovery. Share one approved example folder as an MCP root or have the owner set `VIBERAVEN_MCP_ALLOWED_ROOTS` to its absolute path for this server process. Then call `viberaven_race` with `{"example":true}` in that folder. This writes local example files and checks the bundled SQL. A hosted connection cannot run the code on your machine.

The MCP server is the `@viberaven/mcp` package, listed in the official MCP registry as `io.github.ohad6k/viberaven`. For clients using this shape, confirm the package download and local execution with the owner before configuring it.

```json
{ "viberaven": { "command": "npx", "args": ["-y", "@viberaven/mcp@2.0.2"] } }
```

Use `@viberaven/mcp` for the local stdio connection. The `viberaven` CLI starts Studio when run without a command.

## Production tools

- `viberaven_check_readiness`
- `viberaven_verify`
- `viberaven_strict_gate`
- `viberaven_gate_result`
- `viberaven_context_map`
- `viberaven_actions`
- `viberaven_verify_action`
- `viberaven_heal_plan`
- `viberaven_heal_prompt`
- `viberaven_heal_apply`
- `viberaven_audit`
- `viberaven_init_rules`
- `viberaven_validate_npm_package`
- `viberaven_clean_plan`

The server exposes tools only, no MCP resources or prompts. Start with `viberaven_check_readiness`, read the verdict with `viberaven_gate_result`, and call `viberaven_heal_plan` before `viberaven_heal_apply`. For `rls_disabled`, `viberaven_heal_apply` writes a new migration that enables row level security with no policies, so browser reads of those tables return no rows until policies exist: call it only after the user agrees, and pass `yes: true` only then. Use `viberaven_actions` and `viberaven_verify_action` for provider dashboard steps that repo edits cannot clear on their own. `viberaven_init_rules` writes a VibeRaven advice block, scoped to Vercel + Supabase apps, into the agent files; https://viberaven.dev/agent-rules.md lists exactly what it installs. Preview with its `dryRun` option first.

## Preview tools

These local tools are marked Preview. Each one runs the matching local CLI command in the checkout you give it, and VibeRaven uploads nothing.

- `viberaven_verify_replay`: runs `verify --json`, which replays a recorded tape of HTTP requests against the booted local app and a disposable local PostgreSQL database. It returns SAME, CHANGED with the first changed response or database row, or INCOMPLETE with the reason. The person boots the app and resets the database to the recorded starting state first. SAME covers only the requests on the tape.
- `viberaven_verify_compare` (new in 1.22.0): runs `verify --base <ref> --head <ref> --recipe <file> --json` on two git revisions of a Supabase app. Each run gets a fresh local PostgreSQL 18 with that revision's `supabase/migrations` and a local Supabase API. MATCH and DIFFERENCE (the first step, tables, fields and changed JSON keys) are normal results. INCONCLUSIVE comes back as a tool error with the reason and the next step. Git refs that start with a dash or name a range are refused. It runs project code, which may use the network, so use it on a trusted repo. A MATCH covers only the steps in the recipe.

## CLI fallback

```bash
npx -y viberaven@2.0.2 check
```

Agents should read `.viberaven/agent-tasklist.md` first, then `.viberaven/gate-result.json` for the machine verdict and `.viberaven/context-map.json`. Work the gaps in `topGapIds` order, starting with the action printed between `VIBERAVEN_NEXT_ACTION_START` and `VIBERAVEN_NEXT_ACTION_END`. `npx -y viberaven@2.0.2 next --json` is a different, simpler output: it reads the last scan and returns `type` (`repo-fix`, `provider-guide`, or `done`), `title`, `detail`, `command` (for a gap, `viberaven prompt --gap <id>`), `productionCorePercent`, and `score`. It has no `batchSize` or `requiresUserAction`, and it labels any remaining gap `repo-fix`, even one only a provider dashboard can clear. To decide whether a gap needs the user or a dashboard, trust the stdout block (`type: "provider-action"`, `requiresUserAction: true`) and the `VIBERAVEN_PROVIDER_ACTION` block, not `next --json`. Apply safe repo-code fixes directly or with a supported heal action, respect `batchSize` from that block, and verify once per batch. A `clear` status covers the repo half; the user decides when to ship.

```bash
npx -y viberaven@2.0.2 --verify
npx -y viberaven@2.0.2 --strict
```

`--strict` exits 1 when `gate.status` is `not_clear`; a `warning` status exits 0 unless you use `--strict=warning`. It is for a CI step the user chooses to add.

## Before npm install

Call `viberaven_validate_npm_package`. It checks that the name exists on the public npm registry and flags a name published in the last 14 days within 2 edits of a popular package, or one with empty metadata. An older lookalike name passes, so it is not a full typosquat or malware check. After dependency changes on a Vercel + Supabase app, run:

```bash
npx -y viberaven@2.0.2 check
```

## Boundaries

Do not use MCP to ask for secrets or claim provider dashboard work is complete from repo edits.
