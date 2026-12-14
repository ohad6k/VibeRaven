# Changelog

All notable changes to VibeRaven are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Plan to build database schemas without Docker from Supabase and SQL migrations, Prisma, Drizzle, Django and Rails repositories.
- Plan to ship PGlite with the CLI. Extra runtime setup requires a privacy review.
- Plan for `init` to add a Repository checks section to `AGENTS.md`.
- Plan for a Studio board with Scan, Fix, Re-check and Launch steps, a fix panel and prompts for connected agents.

### Fixed

- Forward migration findings would omit explicitly marked rollback SQL.
- Prisma scalar lists would use the correct nullability. Foreign-key findings would account for partial and multi-column indexes.

### Experimental

- `check --serial` compares concurrent requests with serial runs. `check --rollout` checks compatibility between app versions during a deploy. An incomplete run gives no verdict.

## [1.22.0] - 2026-12-14

### Added

- `viberaven pg --supabase` runs a local Supabase-compatible API on real PostgreSQL 18, with no Docker. It applies `supabase/migrations` and names each failing file with its line and SQLSTATE. It sets `SUPABASE_URL`, the anon and service-role keys and `DATABASE_URL` for the command. Requests run as the JWT role, so row level security behaves as on Supabase. PostgREST features it does not implement answer 501 and name the feature. Auth, Storage, Realtime and Edge Functions do not run.
- `viberaven verify --base <ref> --head <ref> --recipe <file>` (Preview) runs one recipe on two revisions of a Supabase app. Each run gets a fresh PostgreSQL 18 with that revision's migrations and a local Supabase API. It runs three base/head comparisons plus base/base and head/head controls. MATCH exits 0. DIFFERENCE exits 1 and names the first step, tables, fields and changed JSON keys. INCONCLUSIVE exits 2 with the reason. A schema change alone never counts as a data difference. It needs Node 24, and react plus react-test-renderer when the recipe mounts a hook or component. It runs project code, so use it on a trusted repo. Project code may use the network. A MATCH covers only the recorded scenario.
- MCP tool `viberaven_verify_compare` (Preview) runs `verify --base --head --recipe --json` from a coding agent. MATCH and DIFFERENCE are normal results. INCONCLUSIVE comes back as a tool error with the reason and the next step. Git refs that start with a dash or name a range are refused.

### Changed

- The CLI and `@viberaven/pg` 0.2.0 pin `@viberaven/sessions` 0.3.15. It has the same engine as 0.3.14, published from the 1.22.0 release commit.

## [1.21.0] - 2026-12-07

### Added

- `viberaven verify` (Preview) records and replays a local app workflow and reports the first response or database change. When a response, a database state or a step is missing, verify reports INCOMPLETE (exit 3), never the same result.
- `snapshot`, `fork` and `restore` stage disposable local PostgreSQL state for verification. Verify can run against a fork and report the restore result.
- Studio shows the latest local verify receipt and diff under More → Verify.
- `viberaven pg` starts real PostgreSQL 18 for tests and coding agents without Docker: `npx -y viberaven pg -- npm test`. Each connection gets its own backend in one WebAssembly process, so pools, row locks, deadlocks and `SERIALIZABLE` behave as on a server. It listens on 127.0.0.1 on a free port, keeps data in memory and stops with the command. Also published alone as `@viberaven/pg` 0.1.0. The agent rules, the `viberaven` skill and a new `real-postgres` skill tell agents when to use it.

### Changed

- Local checks and Studio run locally by default. Outbound requests require an explicit grant. Studio uses system fonts.
- `connect --yes` grants the account connection request. `VIBERAVEN_CONNECT_WATCH=1` allows automatic migration re-checks on a paired runner.
- `VIBERAVEN_RACE_INSTALL_NODE=1` allows npm setup for Node. `VIBERAVEN_RACE_INSTALL_TOOLS=1` allows npm setup for race tools.
- `VIBERAVEN_PROOF_UPLOAD=1` or `--proof --yes` grants public proof upload. Generated agent rules use local race runs by default.
- MCP npm validation requires `allowNetwork: true`. MCP account checks saved sign-in state locally and uses `refresh: true` for a live lookup.
- Local MCP requires the matching installed CLI. The package pins it exactly.
- Starting a live check saves its scope locally. The live read requires approval.
- `init` creates or updates `CLAUDE.md` with an `@AGENTS.md` import. `doctor --agents` recognizes the import.

### Fixed

- Race resets user schemas such as `pgboss` and `pgmq` between orders.
- `race --real` explains when Docker cannot start.
- On Windows, `check` retries for about two seconds when another process briefly holds `.viberaven/source-check.json` open, instead of failing with EPERM.

## [1.20.2] - 2026-12-01

### Fixed

- The feedback workflow generated by `viberaven init --github` uses separate npm user and global configuration files so installation succeeds on GitHub-hosted runners.

## [1.20.1] - 2026-12-01

### Fixed

- A cold install sets up the local race engine automatically when a race candidate needs it. The CLI reports setup progress and records setup time in JSON output.

## [1.20.0] - 2026-12-01

### Added

- Run `viberaven init --github` to set up VibeRaven PR Check and add guidance to `AGENTS.md`. The GitHub workflow checks the exact commit at the head of each pull request by reading its source files.
- Run `viberaven check --scene <file.scene.mjs> [path]` to test a route, job, or webhook with two or three actors and a local PostgreSQL database. `exactly_once` checks that an effect happens once, `no_lost_write` checks that acknowledged writes are kept, and `latest_wins` checks that an older event cannot overwrite a newer result. A failure must replay twice. If VibeRaven cannot reach a verdict, it explains why. See the scene guide in `race-explore/SCENE2.md`.

### Changed

- Source checks produce fewer false alarms for debug routes, Supabase access and storage rules, and Stripe webhooks. They use evidence from imports, access checks, and what the code reads or writes.

## [1.19.0] - 2026-11-30

### Added

- Run `npx -y viberaven check --race` before shipping code that enforces a quota, invitation cap, or similar limit. It runs two requests against a local PostgreSQL database and reports a race only if the failing order reproduces twice. The result includes a replay command.
- Race checks can run supported Prisma, Drizzle, pg, postgres.js, and supabase-js code, including Supabase Edge Functions and SQL functions called through RPC. If a candidate cannot run, the result gives the reason. Follow the CLI's install prompt to add the optional local engine packages.
- Pass `--scene <file>` to give the race check test data and tell it which app code to call. VibeRaven still runs both requests and checks the outcome. See the [scene contract](https://unpkg.com/@viberaven/cli@1.19.0/race-explore/SCENE.md) shipped with the CLI.
- `viberaven init` adds instructions in `AGENTS.md` to run the check before launch or after a migration and read the task list. Use `init --dry-run` to preview the changes. A local text-mode `check` suggests `init` when it cannot find VibeRaven instructions.
- `viberaven check --source-only --json` scans repository files without starting a database or running app code. Add `--format sarif` instead of `--json` for SARIF 2.1.0 output.

### Fixed

- Race checks use the latest migration definition of each PostgreSQL function signature, so a definition replaced by a later migration stays out of the results.
- If a report write is interrupted, the next `check` recovers it. `report` and `--condense` return exit code 2 with a reason while a write is incomplete.
- On Windows, path-based checks recognize nested files, and a temporary folder already removed by another process no longer breaks report writing.

## [1.18.1] - 2026-11-29

### Added

- `check --fix` can write locally verified fixes for supported Supabase access rules. Use `check --replay --fix` for supported Stripe webhook handlers, or `--dry-run` to preview supported migration fixes. The report flags findings that still need an intent review.
- `prove` checks cross-user access rules against a local database built from your migrations. Use `--claim` to check a specific access rule.
- `check --db` can compare database schema, policy and grant metadata with your migrations using a read-only connection. It reads no application rows.
- Expanded checks for Supabase Storage, database functions, Edge Functions and Auth settings, and for Stripe handlers that suppress retries or apply stale events.

### Fixed

- Required checks that could not finish return `incomplete` with a reason and exit code 2. After an interrupted report write, the next run recovers the report.
- Reduced false alarms for webhook signature verification, environment settings and Supabase checks in repositories that do not use Supabase.
- If npm rejects an ad hoc run in a pnpm-only repository with `EBADDEVENGINES`, run `npx -y viberaven@1.18.1 check /path/to/repo` from another directory.

## [1.17.0] - 2026-11-28

### Added

- `check` tests whether a signed-in user can change fields your server should control, such as account roles, using a local database built from your migrations.
- `check --replay` tests Stripe handlers with duplicate and out-of-order events in a local sandbox. Events that cannot reach a database write or side effect are marked unclear.

### Changed

- Improved scan speed on larger repositories.

### Fixed

- Recognizes webhook signature checks delegated to a local helper. Ignores attempted field changes that a database trigger undoes.

## [1.16.0] - 2026-11-28

### Added

- Checks now follow billing state through Supabase Edge Functions and their helpers. They also flag duplicate notifications and payment writes that can fail because of a database trigger.

## [1.15.0] - 2026-11-27

### Added

- Checks now flag payment webhook handlers that can apply the same event twice or let an older event overwrite newer billing state.

## [1.14.1] - 2026-11-27

### Security

- Proof uploads restrict GitHub OIDC tokens and repository keys to VibeRaven and local test endpoints. The upload fields are documented.

## [1.14.0] - 2026-11-25

### Added

- After a clean check or a verified fix, the CLI can offer to save the rule as a pull request check or an agent reminder for you to review.
- AI SDK agents can call VibeRaven migration checks and look up provider guidance through the AI SDK integration.

### Fixed

- Supabase migration checks support `config.jsonc` in the CLI and hosted MCP, including when a TOML file also exists.

## [1.13.0] - 2026-11-21

### Added

- Race tests cover more SQL inside functions and triggers. Automatic setup can use other schema files and generated types when migrations are incomplete, and reports which results rely on that reconstruction.
- The migration-check workflow can run supported race tests without a hand-written spec and update a single pull request comment.

### Fixed

- A race test that runs out of time without a verdict exits with code 2.

## [1.12.1] - 2026-11-20

### Changed

- Generated race checks stay local by default and print a summary for your pull request. Use `--proof` to upload a shareable record.

### Fixed

- If migrations are missing, the retry command preserves your spec, bootstrap file and migration path.

## [1.12.0] - 2026-11-20

### Added

- `init --ci` sets up a pull request check for changed Supabase migrations. `race --load-only` checks whether migrations load in the local test database.
- `race --real` can test supported webhook handlers with duplicate or out-of-order events and reports handlers it could not check.
- Check, race, connect and init return structured results with a next step. Commands that need an app folder explain where to run when started from an empty folder.

### Fixed

- First-run and replay commands handle paths across Windows drives. Init preserves existing UTF-8 byte-order marks and line endings.

## [1.11.0] - 2026-11-19

### Added

- Run deeper local race tests without signing in. Completed runs can optionally produce a shareable proof for a pull request. Broken runs stay local.
- `connect` can link the current GitHub repository to your VibeRaven account after you approve it in a browser.

### Fixed

- Race setup can install its runtime when npm omits optional dependencies. Setup no longer requires a local CLI dependency to run the project handoff.

## [1.10.0] - 2026-11-16

### Added

- Preview `viberaven race`: writes specs for supported count-limit triggers or reads an explicit two-user spec, runs every bounded statement issue order on PostgreSQL 18.6, reports broken invariants and replays a pinned prefix with protocol-byte comparison.
- Independent `@viberaven/sessions@0.1.0` engine package, with Node 24+ and Chrome Worker JSPI support, hashed replaceable runtime assets and retained upstream notices.
- A small synthetic capacity-race example with expected output, replay and fix instructions, methods and explicit coverage limits.
- Contributor and security reporting guidance, a code of conduct, and issue and pull request templates.

### Changed

- Clearer GitHub and npm introductions, package metadata, host requirements and agent setup instructions.
- CLI, MCP and shim version alignment at 1.10.0, with maintained docs, skills, agent manifests and staged site pins aligned for this release. Sessions has its own 0.1.0 version.
- Sessions is an optional CLI dependency: the free `check` keeps Node 20+ support and its existing behavior. Missing or unsupported race runtimes report an error.


## [1.9.0] - 2026-11-10

### Added

- `viberaven handoff`: one link for what a coding agent needs from you.
  - **What it asks for:** keys in `.env.example` missing from `.env.local` (Supabase, Stripe, site URL), an auth redirect step when a callback route exists, and extra steps from an optional `handoff.json`.
  - **The page:** "Your agent is waiting for N things", with deep links to the right dashboard screen and format checks. It runs on 127.0.0.1 with a one-time token.
  - **Secrets:** values are written straight to `.env.local` and never pass through the chat or the logs.
  - **Waiting:** the command waits until the steps are done. `--status` lets an agent check later, and `--no-wait`, `--json` and `--timeout` are available.
  - **Lab result:** cold coding agents asked only to get a starter running called it 10/10 and handed the link to the user 8/10, with no secret leaks and about half the tokens of a plain README.
- `init` adds `"setup": "viberaven handoff"` to `package.json` when no `setup` script exists.

## [1.8.0] - 2026-11-09

### Added

- `live`: the first live check on a computer can run before sign-in.
  - **When:** the site flag `firstLiveBeforeSignIn` (https://viberaven.dev/flags.json) is on, no account is stored and this computer has not run one before.
  - **What runs:** the Supabase read on this computer with your own token, as before. It ends in `completed_unclaimed`, and `npx -y viberaven@1.10.0 login` is offered to keep checking.
  - **What it saves:** a timestamp-only marker (`first-live-used.json`) in the config folder, so the next live check uses the usual account flow.
  - **What it sends:** one path-only request to `/go/live-first`, which counts these checks.
  - **When it stays off:** a missing or unreachable flag, a signed-in user or an existing marker keep the previous flow unchanged.

## [1.7.11] - 2026-11-07

### Added

- On a Supabase app, `check` now opens with a `Next step:` line that tells the agent to offer the user the optional live check of their Supabase project (`npx -y viberaven@1.10.0 live start --provider supabase --project <project-ref>`), what it reads (RLS flags, policy presence and grants, not rows) and that the user signs in themselves.
- The agent section that `init` writes to AGENTS.md and CLAUDE.md now asks the agent to end its answer on a Supabase app with that same offer. It never starts the check or signs in for the user.
- In local tests with fresh agents, the offer reached the user in 9 of 16 runs (Codex 6/8, Claude Code 3/8), up from 0 of 16.

## [1.7.10] - 2026-11-07

### Fixed

- `live` Supabase checks now complete on a default hosted project. The read-only query endpoint runs under Supabase's 2-minute default statement timeout, and the old 60-second requirement made every check stop as `not_checked`.
- A table with RLS on and no policies is no longer reported as a problem. It denies every row to `anon` and `authenticated`, so only a granted table with RLS off is flagged.

## [1.7.9] - 2026-11-06

- `init` writes a shorter agent section to AGENTS.md and CLAUDE.md that asks the agent to run `npx -y viberaven@1.10.0 check` itself for Supabase access, migration, policy or webhook work, and to use the real output. In local tests with fresh agents, Codex and Claude Code each ran the check 8/8 times with the section (agents without it: 0/37), and 11/12 times in six real repositories that already had their own instructions, where the task asked the agent to read them. An older VibeRaven section is replaced in place; the user's own text is kept.
- `check` ends with a short "For agents" note: the report reads local repository evidence only, not live provider settings, and the agent should list expected allowed and denied cases per role. With it, Claude Code used the result correctly 7/8 times (4/8 before).
- The CLI no longer ships an unused copy of anime.js (115 KB of minified code no page loaded). Socket flagged it as minified code in the `viberaven` dependency tree.
- `init --proactive` opts the repository into provider-sensitive checks; `--dry-run` previews the generated instructions and optional reminder. `check --changed [--base <ref>] [--json]` checks affected provider areas with full repository context, reports unavailable evidence explicitly, and preserves full-scan artifacts.
- Both full and changed checks retain one grouped `needs_runtime_check` SQL follow-up, with ranked locations, nested details and replay evidence. Unresolved SQL is not a clean scoped verdict or a duplicate blocker.
- Provider guidance retains the November 3 Next.js security release (16.4.5 / 15.5.29) and uses installed or locked versions rather than declarations to assess patch status. Supabase CLI v3 guidance distinguishes the release, migration-guide update and default-install announcement; matchers point to removed config, implicit local targets and configuration precedence without assuming the installed CLI or authorizing hosted mutations.
- Installed agent instructions prefer local `changes` for provider CLI/SDK upgrades before general playbooks. Provider guidance is advisory; repository checks do not establish live provider or deployment state.
- Includes the provider coverage, SQL precision and runtime grouping improvements from PR #308.

## [1.7.8] - 2026-11-02

- `changes` and `check` cover five more dated provider changes, each with file and line: the Next.js October 14 security release (critical fixes in 16.4.1 and 15.5.28), Stripe API version Endive rejecting `payment_method_types` (stripe 23 pins it, and models still write `payment_method_types: ['card']`), OpenAI model shutdowns (2026-10-23, 2026-12-11, 2027-01-14), Lovable AI Gemini retirements, and Claude model retirements. Exact model IDs only: `gpt-4` never matches `gpt-4o`, and Bedrock or OpenRouter IDs are left alone. `changes` now reads every entry in the pack; the MCP tool still returns at most 8.
- The account step at the end of `.viberaven/agent-tasklist.md` is a command an agent can offer, not a link: `npx -y viberaven@1.10.0 login --json` opens a free account the person approves in their own browser (steps at viberaven.dev/auth.md), asked first. Agents never opened the old /go/ link. `check --json` adds the same command as `nextStep.signup`.
- The publishable key guide opens with what a pasted `sb_publishable_` key is: public by design, not a leak by itself (Bing shows agents searching literal keys).


## [1.7.7] - 2026-11-02

- Provenance: built and tested from commit `d4c95504f2a7b091218a92199f45cab695a5b6e0`. npm's `gitHead` for 1.7.7 shows `473932f4` because the tarballs were published from another folder; the published integrity of all three packages matches the clean build of `d4c95504`. Publishing now goes only through `scripts/publish-from-clean-clone.mjs`, which refuses that path.
- `check` prints each finding's `path:line` on its own line under the title, the way ESLint and tsc print it, and `check --format sarif` prints SARIF 2.1.0 (one rule per gap id with its guide and app test) for GitHub code scanning and editors.
- The homepage title and description say what VibeRaven is (an open-source CLI for Vercel + Supabase apps, and what it lists), and the service role key guide is titled the way people search for it.
- Each finding gets a test of the app's behavior after the fix, beside the rescan: `**Test the app:**` in `.viberaven/agent-tasklist.md`, `testTheApp` in `check --json`, and the end of `prompt --gap <id>` (15 finding ids).
- `prompt --gap <id>` prints the prompt in a coding-agent shell or when stdout is not a terminal, instead of copying it to the clipboard where the agent cannot read it.
- `provider_playbook` takes an optional `topic` and returns only the matching items: `{"provider":"supabase","topic":"pooler"}` is about 1.5k characters instead of 11k.
- viberaven.dev/auth.md describes how an agent opens a free account for the person (device code, approved in their browser); llms.txt links it.
- Every markdown answer the site serves to agents ends with a pointer to llms.txt and the repo check, offered as the user's choice.
- New page with original findings: what the check found in 25 public Supabase repos, and its hand-checked precision (viberaven.dev/supabase-repo-study-2026-11.md).

- Precision: four false positives found by hand in a 25-repo sample are gone. A file named `auth.js` is not Auth.js; React Native's `ios/.xcode.env` is not a credential file; the grants check orders migrations by timestamp only when both files carry one; a `security_invoker` view no longer needs its own grant, and an owner-rights view gets a view-specific fix. Critical findings judged correct went from 14 of 20 to 15 of 16.
- New checks: a debug or diagnostic API route that returns env or request internals (`public_debug_endpoint`), and a private key pasted into a tracked Markdown or docs file (`secret_in_docs`).
- In a coding-agent shell (Claude Code, Codex, Cursor, Gemini CLI), the bare `npx -y viberaven@1.10.0` runs `check` instead of starting the Studio server that never returns.
- init rules teach one phrase, "check this with viberaven", tell the agent to prefer the current CLI output and `.viberaven/` files over what it remembers, and look at the project before running the check.
- The npm pages for `@viberaven/cli` and `@viberaven/mcp` no longer pin 1.6.12; `check` comes first and `changes` is listed. `--agent-mode` from older releases still runs.
- The hosted `check_supabase_migrations` uses the same rules as the CLI again.

## [1.7.6] - 2026-11-01

- `check` prints `Guide: <url>` under each finding that has a published fix page, and `--json` adds `guide` (ten finding ids, each page live and naming its id).
- When provider changes are found and the project has no VibeRaven rules, `check` and `changes` offer init with what was found: "Found N provider changes in this repo. So your agent checks the next ones before each deploy: npx -y viberaven@1.10.0 init". `--json` agentSetup carries `reason: provider_changes_found`.
- `recent_provider_changes` answers with entries end with how to see which of them affect a repo (`npx -y viberaven@1.10.0 changes`).

## [1.7.5] - 2026-11-01

- `check` lists the provider changes that affect the repo (file:line and why), adds `providerChanges` to `--json`, and adds a table to the PR comment (`--markdown`); fix and official source stay in `viberaven changes`. Score and exit code are unchanged. Found by a rules lab: with init's rules an agent ran `check` in 2 of 3 tasks but got no blockers on a repo with a new table missing its grant and a Node 20 pin.
- CLI dead ends name the next command: an unknown command prints one line with the closest command instead of the whole help; `check <path>` on a missing folder exits 1 instead of reporting no blockers; `changes --path` says to pass the folder as an argument.
- `recent_provider_changes` with no match names the providers, the error-code retry and `npx -y viberaven@1.10.0 changes`.

## [1.7.4] - 2026-11-01

### `viberaven changes`

- New command: `viberaven changes [path] [--json] [--strict]` matches each dated provider change in the recent-changes pack against the repo and prints affected, review, not affected or not checked by repo, with file, line, fix and official source. It covers Supabase Data API grants for tables created since 2026-10-30, Supabase legacy anon and service_role key variables, Vercel Node 20 `engines.node` pins, Next.js `cacheComponents` route configs, Railway `railway.json` / `railway.toml`, Lovable projects and Clerk development keys in `.env.production`. File reads only, no network, no key values printed; tests and fixtures are not counted as evidence. Exit code 0 unless `--strict` finds an affected change.

### Public README contribution (PR #80)

- The GitHub and npm READMEs open with what `viberaven check` finds (tables without RLS, `using (true)` policies, service_role keys in client code, anon-callable security definer functions, the wrong pooler port, unverified Stripe webhooks) and add a gap table with the related Supabase Security Advisor lints, a real output example, when to use it and when not to, and how it compares with Supabase Security Advisor, OWASP ZAP, Semgrep, Snyk, CodeQL and Playwright.

## [1.7.3] - prepared locally, not published

- Scope Supabase checks to actual provider evidence. Missing SQL is informational `rls_not_checked`; real table-without-RLS remains a blocker. Session poolers on port 5432 are recognized.
- Preserve the Windows PowerShell UTF-8 BOM while adding the init script, existing scripts and customized Skills.
- Local MCP adds account and human-requested sign-in tools sharing the CLI credential store. Pro account output links to billing management; account reads create no checkout.
- Tasklists and hosted MCP results include a visible optional account continuation. CLI-origin visitors can sign in without a repository URL, and all six hosted tools have valid counted handoff routes. Local checking remains free without login.
- Account-linked work/live resumes expose an exact login fallback and retain the same task. Owner-led billing and live-step readiness guides distinguish fixtures from unobserved payment/provider acceptance.
- Integrates M1–M5 for a next-only candidate. No payment, deployment or provider completion is implied, and no comparative coding advantage is established.

## [1.7.2] - 2026-10-31

Published to `next` and moved to `latest` on 2026-10-31, for all three packages.

### Changed

- Device sign-in splits the public approval code from the private polling credential. `viberaven login` shows a short `user_code` (`XXXX-XXXX`) and opens an approval page at `https://viberaven.dev/connect?user_code=...`; only the CLI holds the polling credential. Sign-in from 1.7.1 does not work against the updated API, so update the CLI. Codes issued before the change stay valid for at most ten minutes. Existing sessions and local `check` and `init` need no login.
- The next step in `check --json` is now the plain link `https://viberaven.dev/go/cli/check`. The check still sends nothing anywhere.
- `missing_csp_header` reads `proxy.ts` as well as `next.config`, `middleware.ts` and `vercel.json`. A Report-Only header, the header name in a comment, or middleware that only covers `/api` no longer clears it.

### Added

- A catalog of dated provider changes, shared by the CLI and MCP. `viberaven provider <name> --recent` lists them for one provider, and the local and hosted MCP servers add a `recent_provider_changes` tool. The local MCP server now lists 27 tools.
- `secret_key_in_client_env` flags a server credential name under a browser prefix such as `NEXT_PUBLIC_` or `VITE_`, for example a Clerk secret key, a Polar access token or a Firebase private key. The value is never printed.
- After a Supabase RLS, grant or security definer finding, `check` prints an optional live catalog command (account required, the person approves in the browser). It prints an `init` hint when the repo has no VibeRaven Skill or rules.
- No production deployment of live checks or payments is claimed. Vercel live reads remain unsupported.

## [1.7.1] - 2026-10-29

Published to `next` on 2026-10-29 and moved to `latest` on 2026-10-30, for all three packages.

- `npx -y viberaven@1.10.0 init` installs the repository Skill for Codex at `.agents/skills/viberaven/SKILL.md` and for Claude Code at `.claude/skills/viberaven/SKILL.md`; `init --agents codex` installs the Codex one. A Skill someone else wrote at that path is left alone.
- The experimental RLS test no longer passes blind UPDATE, DELETE or reassignment probes merely because a SELECT policy hides another user's row.
- Local MCP prefers a matching installed CLI and reports execution failures separately from completed findings.
- This export preparation restores the synthetic Resend provider-boundary example from public PR #53 and production-context sample from #54 with contributor credit, and adds a dry-run-first sync guard that preserves public files. The runnable candidate starter is held from the export until its published package, wrapper, workflows and README are reconciled.
- No dependency upgrades, and no API deployment or migration is needed.

## [1.7.0] - 2026-10-28 (`next` only)

All three packages were published to `next`; `latest` remains 1.6.12. Recorded CLI/MCP tarball contents matched the reviewed integrity, while their registry `gitHead` provenance caveat remains unresolved for those immutable versions. This entry records package availability, not completed provider acceptance or stable promotion.

- Explicit `init --agents claude` also installs the project Skill; custom Skills remain preserved and dry-run stays read-only.
- Generated PR feedback and inert starter workflows use Node 24 and SHA-pinned Node 24 actions, with automatic package caching disabled and explicit ZIP artifacts. The PR check and trusted feedback workflows use an independent recheck; this does not update the published Marketplace Action.
- Adds bundled provider playbooks through `provider <name>` and `provider_playbook`, using one validated pack format with a Supabase example. Reading local guidance requires no account or provider access.
- Adds saved task contracts and `work start/resume/status`; optional account-linked execution retains the request through connection, quota and payment readiness. This path requires compatible API migrations and deployment; npm publication alone does not enable it.
- Adds free local `work prepare/verify/report` and local MCP equivalents: reviewed expectations and baseline tests, bounded Node/module/HTTP observations in Docker, current-source evidence and Markdown/JSON reports. Unsupported behavior remains not checked; no comparative quality advantage is established.
- Init now supplies a draft task-contract template and shared proof workflow while preserving custom files. Direct agent edits followed by local verification do not require account-linked `work resume`.
- Includes the experimental Supabase catalog-only live-read adapter and separate live-step ledger foundation. Live steps remain disabled by default, Vercel live reads remain blocked, and existing work allowances are unchanged. No live-provider or real-payment acceptance is claimed.
- Adds bounded OpenAI browser credential wiring detection; values are omitted and deployed exposure is not claimed. Local MCP retains structured CLI results despite npm diagnostics.
- Hosted changes prepared alongside the packages include recoverable MCP input errors, client attribution and task-oriented descriptions, plus the approved sign-in, apps and account design. They require their own deployment and are not installed by npm.
- `viberaven init` writes a short rule block (about 180 words) into AGENTS.md, CLAUDE.md, GEMINI.md and copilot-instructions.md, moves the full loop to `.viberaven/agent-rules.md`, and installs the Claude Code project skill at `.claude/skills/viberaven/SKILL.md`. A skill file someone else wrote at that path is left alone.
- `viberaven init` adds one package.json script, `viberaven:check` (`npx -y viberaven@1.10.0 check`), instead of `viberaven:gate`, `viberaven:verify` and `viberaven:strict`, which ran the older `--agent-mode`, `--verify` and `--strict` flows. Scripts an earlier init wrote are left as they are.
- The `viberaven` and `@viberaven/cli` npm descriptions and keywords name the same checks (adds `launch-checklist` and `vibe-coding`), as described by public PR #80.
- `viberaven check --json` adds `nextStep`: one link to viberaven.dev tagged `?src=cli&tool=check`, so a sign-up that follows can be attributed. The terminal verdict is unchanged, and check still sends nothing anywhere. The README's Try it links carry `?src=readme&tool=try_it`.

## [1.6.12] - 2026-10-15

- The preview is restarted, not only reloaded, when the dev script runs several processes (`concurrently`, `&`, `npm-run-all`) or uses `vite-node`, so a changed server is never left on its old code.
- Undo and putting a file back answer as soon as the files are back; the preview restarts after, instead of holding Undo until the app answers again.
- CLI, shim and MCP release pins are aligned to 1.6.12.

## [1.6.11] - 2026-10-15

- After a change, the preview runs the changed code. A dev command that does not reload by itself (`node server.js`, for example) is restarted after the agent's edits, after Undo and after putting a file back; before, it kept serving the code from before the change while "Page loads" passed. Next.js, Vite, nodemon, `--watch` and similar dev servers still only reload the page.
- `viberaven connect` marks a plan from Ask with • and a stopped run with ■, not ✗, which stays for a run that failed.
- CLI, shim and MCP release pins are aligned to 1.6.11.

## [1.6.10] - 2026-10-15

- Undo puts a file back byte for byte. In a repository checked out with `core.autocrlf` (common on Windows), a file the agent changed used to come back with LF line endings instead of its original CRLF. It now gets its exact earlier bytes, line endings and final newline included, and its diff shows only the lines the agent changed.
- CLI, shim and MCP release pins are aligned to 1.6.10.

## [1.6.9] - 2026-10-14

- `viberaven connect --session <id> --token <code>` links a project folder to its app on viberaven.dev. Copy the line from the app page; it works once, for 10 minutes. While that terminal stays open, checks requested on the site run on your computer and only the summary and finding titles are sent back. Ctrl+C or closing the window disconnects. The connection is opt-in. Local Studio and repository checks remain available without a VibeRaven account; coding agents and optional hosted checks use their own network services.
- Changes asked on viberaven.dev run through `connect` with your own coding agent (Claude Code, Codex or Gemini CLI), in Ask or Edit mode only, in the connected folder. The site shows the steps, the changed files, your app's checks and the running app, and Stop ends the run. A change also sends back the diff of the files it changed, so Review works on the site: secrets are redacted, env and key files are left out, and diffs are capped at 40 files of 20,000 characters each. Undo from the site restores only attributed Claude Code edits that have not changed again; other changes require manual review.
- Studio: All actions lists what runs now as rows and what is coming as a wall of provider logos and icons, with search and a filter by kind.
- Studio: the browser tab shows the same raven icon as viberaven.dev.
- Website changes require sign-in: Free includes two changes per account; Pro includes up to 300 changes per billing month, separate from the full-check allowance. Coding-agent access and usage come from your own provider account.
- CLI, shim and MCP release pins are aligned to 1.6.9.

## [1.6.8] - 2026-10-14

- Studio can start a supported app preview and run a requested code change through a connected coding CLI, then show project checks, the running result and a diff. Ask mode returns a plan without editing; Edit and Full use the corresponding CLI access mode.
- Claude Code runs record confirmed edits for attributed Undo. Changes that cannot be attributed or have changed again are left for manual review. Restores save backups. Shell-based edits and Codex/Gemini runs do not get automatic Undo in this release.
- Action workspace Git calls disable repo-configured helpers, and a failed starting-state check prevents the agent from running. A Stop button rerender issue found in the browser walkthrough was fixed.
- Dedicated provider setup actions remain labelled as planned demo scenes; they are not available auth, database, payment or deployment operations.
- The last full check is kept for the folder it ran on and opens again from the Launch step after a reload or a new Studio session, with when it ran and a note that later changes are not in it. It is stored next to the VibeRaven sign-in in the per-user config directory, never inside the repository, and a malformed file is ignored.
- Studio chrome is simpler: the VibeRaven raven and wordmark as on viberaven.dev, an Agents tab for the coding agents sheet, a plain close button on panels, two-line findings with one Fix action each, and one line for an agent that is already connected.
- "Database queries with no row limit" is a repository fix in the listed files instead of a Supabase dashboard step.
- CLI, shim and MCP release pins are aligned to 1.6.8.

## [1.6.7] - 2026-10-09

- Local Studio keeps manual Stripe handler and signature repairs reachable from Findings and Fix. Human consent remains separate from provider-dashboard work, and RLS confirmation warnings are preserved.
- Repository results and heuristic scores describe tested source evidence. The optional hosted review retains upload preview and confirmation; it does not verify live deployments or traffic capacity.
- Environment template filenames no longer cause filename-only credential blockers. Private-looking files and content-based credential checks remain.
- Next.js not-found file presence uses discovered paths beyond the sampled file contents. Deployed route behavior still requires separate verification.
- CLI, shim and MCP release pins are aligned to 1.6.7.

## [1.6.4] - 2026-10-05

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` release together as 1.6.4.
- Missing-RLS findings and audit summaries describe access as depending on table grants, instead of assuming an anonymous visitor can read and change every row. Detection, severity and default exit behavior are unchanged.
- The launch review guide explains default warning thresholds and `--strict=warning`. A reproducible eight-case RLS comparison includes pinned scanners, identical SQL fixtures and local PostgreSQL checks.

## [1.6.3] - 2026-10-04

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.3.
- The agent task list routes repo findings (open policies, grants, definer functions, service role keys, unsigned Stripe webhooks, env var drift) to repo-code tasks with the file, line and fix, and lists steps outside the repo (rotate a key, apply a migration live, set the webhook secret) as user steps.
- One verdict rule across `gate-result.json`, `actions.json`, `context-map.json` and the Studio. "No blockers in repo checks" replaces "Launch ready".
- After a fix, its outside-the-repo steps appear as `userFollowUps` in `check`, `check --json` and `--agent-mode`.
- Providers count only from repo evidence, not docs mentions; the summary shows "none found" for an area with nothing detected, and the launch playbook covers detected providers only.
- `.viberaven/gaps/` drops files for resolved findings, and gap JSON evidence includes the file and line.
- The README notes `npx.cmd` for Windows PowerShell when `npx` is blocked, and the npm descriptions name the Supabase RLS and security check.

## [1.6.2] - 2026-10-03

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.2.
- Open-policy findings (`rls_policy_allows_all_read`, `rls_policy_allows_all_write`) now say when the policy's name promises owners, admins or members but the SQL checks nobody, and when a policy names the service role, which bypasses row level security and never needs one.

## [1.6.1] - 2026-10-01

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.1.
- `viberaven --stack supabase,vercel,stripe` opens the Studio with those services already picked, on the Services sheet. The Open your app step is now this one command.

## [1.6.0] - 2026-10-01

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.6.0.
- `check --base <ref>` reports what a change did: findings it introduced, findings it fixed, and the ones that were already on the base. It compares against the merge base, as a pull request diff does, and reads the base from git's object store without a checkout, so hooks and filters never run and the working tree is not touched. When the same check fires on both sides, a newly named table counts as new: a second table without RLS shows up even if the base already had one. With `--base`, the exit code counts only blockers the change introduced.
- `check --markdown` prints a pull request comment: new blockers first, fixes next, earlier findings folded away, and the `fix` command for the first one.
- `init --github` writes `.github/workflows/viberaven.yml`. Every pull request gets one VibeRaven comment, updated on each push, and a job summary. It runs in the repository's own GitHub Actions, so private repositories work and the code is never uploaded. It is advice by default; blocking merges is one step to uncomment.

## [1.5.3] - 2026-09-29

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` ship together as 1.5.3.
- `init` writes advice instead of gate rules. The VibeRaven block in AGENTS.md, CLAUDE.md, GEMINI.md, the Copilot instructions, the Cursor rules, `.viberaven/agent-context.md` and `.viberaven/mission-map.md` now says when a pass helps (AI-built apps on Vercel + Supabase, before launch or handoff, after a migration or policy change), that it is advice, not a gate, and that it is a repository check, not a live database test. Running `init` again replaces a 1.5.2 block in place and keeps your own notes outside the VibeRaven markers. `doctor --agents` flags a file that still has the 1.5.2 gate rules.
- The MCP server sends instructions with the same scope when a client connects, and its tool descriptions no longer call it a production gate. `viberaven_validate_npm_package` says exactly what it checks instead of "looks safe", and `viberaven_gate_result` says it runs a fresh scan.
- `rls_disabled` found in a repo migration is now a repo change that needs the user's yes, not a provider action. Enabling RLS without policies makes browser reads of those tables return no rows until policies exist, so the task says to ask the user first. After a yes, the heal writes one new migration that enables row level security on each table the migrations leave without it and adds no policies. It refuses, with the reason, when the latest migration touching a table turns RLS off on purpose, when the tables come from SQL outside a `migrations` folder, or when the migrations are not named with a 14-digit timestamp.
- `fix --gap <id> --dry-run` applied the fix. It now writes a plan and changes no project files.
- `missing_stripe_webhook` now fires only on the stripe package or code that uses Stripe, not on a `STRIPE_SECRET_KEY` line in `.env.example` or a doc.
- Printed verify commands use the `--verify --action <id>` flags instead of an unknown `verify` command, and the Studio's verify lane for a gap re-runs the check.
- Heal rollback instructions work as written, and two heals started in the same second no longer share a folder.

## [1.5.2] - 2026-09-28

- The MCP tool `viberaven_clean_plan` works again: the CLI routes `clean --plan`, and the tool writes and returns its cleanup plan. The plan deletes nothing.
- A new test calls every advertised MCP tool through the built CLI.
- CLI, MCP server, launcher and the MCP Registry entry are aligned at 1.5.2. No provider settings, authentication, billing or database schema changed.

## [1.5.1] - 2026-09-26

- `viberaven`, `@viberaven/cli` and `@viberaven/mcp` now ship together as 1.5.1.
- Experimental `viberaven rls-test` checks a declared permissions matrix locally with optional PGlite. Ambiguous results remain Unknown; local results do not prove production behavior. Worker startup failures and timeouts are reported without leaving the worker running.
- Stripe webhook checks more conservatively recognize signature verification in imported helpers. Environment-variable and database-pooler checks now require more specific repo evidence. These are static checks, not runtime verification.
- Studio full checks refresh the account plan. Credential retries and session-only sign-in preserve access when saving fails; sign-out remains effective in the current Studio when a saved token cannot be removed.

## [1.5.0] - 2026-09-24

### Security

Everyone on an earlier version should update.

- The local Studio no longer accepts requests from other websites. In 1.4.4, any web page open in your browser could send requests to the Studio and start a coding agent in full-access mode in your project. Now every request must use the Studio's own host and port, API calls and state-changing requests need a per-session token that only the Studio page has, state-changing requests must be JSON, and the page cannot be framed.
- Git runs hardened. A repo's own `.git/config` could make `viberaven check` and the Studio run commands (fsmonitor, hooks, clean and smudge filters, external diff and textconv drivers, gpg on signed commits). All git calls now switch these off, and working-tree commands are refused when the repo points its working tree at another folder.
- The Studio refuses to write to a repository the folder does not own, so a rollback can no longer move another repository's HEAD. When a git command is refused, the Studio shows the reason instead of an empty result.

### Added
- The Studio is rebuilt as one Stack screen: your readiness score, every provider as a graded card (Connect, Check live, See fixes), the blockers list, and the agent panel beside it. "Connect my app" sets up services with your coding agent.
- `Check live` runs a read-only verification through the provider's MCP server with your connected CLI and remembers the result per provider (`.viberaven/provider-verify.json`).
- MCP recipes for Cloudflare, Render, Neon and Railway, detected from the repo.
- A stop button for a running agent. Agent runs may take up to 10 minutes before they are stopped (was 2).
- Model pickers built from real ids: Codex from its own model cache, Claude from CLI aliases, Gemini 3 and 2.5.
- "Run full check" in the Studio: the hosted VibeRaven check, after you sign in with a device code. The Studio shows the exact redacted request before you confirm it, and sends only the folder name, not the folder path.
- Supabase checks read each table and policy: row level security per table, policies whose condition is a bare `true` for anon, authenticated or public (critical for writes), grants to anon or authenticated on a table without RLS, security definer functions the Data API roles can still execute, and service role or `sb_secret_` keys under a client env prefix or in client code. Each finding shows its file and line, and the fix where there is one.

### Changed
- Access modes now change the real command: Claude `--permission-mode plan|acceptEdits` or `--dangerously-skip-permissions`; Gemini `--approval-mode auto_edit|yolo`; Codex sandbox `read-only|workspace-write|danger-full-access` with `--ask-for-approval never`. Before, Claude's Ask and Approve ran the same command, and so did Gemini's Approve and Full.
- "MCP connected" is now "MCP configured": it means an entry exists in a config file, nothing more.
- `@viberaven/mcp` 1.5.0 runs exactly `@viberaven/cli` 1.5.0 instead of whatever version npx resolves. Of the npm settings in its own environment, it passes on only registry, proxy, TLS and auth settings.
- The CLI package is smaller: about 6.9 MB instead of 15.0 MB to download.

### Fixed
- `viberaven check` no longer reports "No RLS policy proof" or a pooler warning on projects that do not use a database.
- A second `check` run no longer adds a false `auth_secret_missing` blocker from reading VibeRaven's own `.viberaven` output.
- The Studio's own `.viberaven` folder no longer counts as uncommitted changes, so it no longer blocks a rollback.
- Chat no longer spawns a CLI that is not installed and no longer shows a raw shell error as the agent's answer.
- Codex chats failed on current Codex versions because of the removed `on-failure` approval value.
- Probe output no longer includes the account email, org id or the home directory path.

### Removed
- The previous card-table cockpit and its inlined client.

## [1.4.4] - 2026-07-26

### Fixed
- The **"Connect your environment"** panel no longer reports a provider as "Connected" when that provider isn't in your project. It was reading your global MCP config (`~/.codex/config.toml`), so a repo with no Vercel, Stripe or GitHub still showed those slots as connected while the provider card beside them correctly said "not in this project." Project membership now decides.
- Clicking a provider that isn't in your project opens the "help me add it" mission instead of an MCP connect that couldn't do anything.

### Changed
- The Studio header now shows the **score**, the same 0 to 100 number `viberaven check` prints, next to the provider card grade, and both carry their scale. Before this the header showed an unlabelled "GRADE" on a 0 to 10 scale while the terminal printed a 0 to 100 score, so one repo could read 0.0 in the Studio and 65 in the terminal with nothing explaining the difference.

## [1.4.3] - 2026-07-07

### Added
- **Locked provider cards.** A provider that isn't in your project now renders as a locked card, its logo dimmed behind a gold lock seal, instead of a blank back, so you can see which provider it is and that it unlocks by adding it.
- **Sealed pack reveal.** Provider cards in the opening pack stay sealed until you flip them, then reveal the provider's foil face.

### Changed
- The Studio now reports a provider that isn't in your repo as **"Not detected"** instead of falsely showing "repo evidence found."
- The start-here call-to-action uses a more readable typeface.
- **PostHog** now always points to dashboard-ingestion proof: analytics ingestion can't be verified from repo code, so it's flagged for the provider dashboard.

### Fixed
- Provider detection no longer false-positives: Clerk on any `middleware.ts`, Resend on the word "email", Stripe on "webhook", or GitHub on a README no longer count as evidence of a provider.
- Locked cards now include the remove control when placed on the table.

## [1.4.2] - 2026-07-06

### Changed
- Pack-opening polish.

---

Releases before this changelog predate it; see the Git history and release tags for details.
