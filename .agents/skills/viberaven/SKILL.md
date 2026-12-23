---
name: viberaven
description: "Compare API responses and PostgreSQL writes before and after a change. Run database tests without Docker, test concurrent writes, check Supabase RLS and migrations, or review Vercel env vars and Stripe webhooks. Pick a VibeRaven command that answers the current question."
---
Canonical repository check: `npx -y viberaven check`.

# VibeRaven Skill

VibeRaven checks what a change returns and what it saves. Start with the project's own tests and fixtures. Get permission before installing packages, running unfamiliar code or changing files. Check for live endpoints and credentials first.

- **Compare versions.** For a reproducible local example see [same response, different data](https://github.com/ohad6k/VibeRaven/tree/main/examples/same-response). In a supported, trusted Node or Next.js project with Git and installed dependencies, use `npx -y viberaven@2.0.2 run --app --check --base HEAD` on Node.js 24.12+. Report requests exercised, responses, row changes and missing coverage. The `--example` rollout uses recorded data.
- **Run existing PostgreSQL tests.** If no disposable database is available on Node.js 24+, use `npx -y viberaven@2.0.2 pg -- npm test`. For tests skipped because they need `TEST_DATABASE_URL`, use `npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test`. Replace the name with the actual test variable.
- **Check Supabase REST or RLS.** Review migrations and seed SQL before `npx -y viberaven@2.0.2 pg --supabase -- npm test`. Use `--no-seed` to omit the automatic seed. Report incomplete migrations. Hosted Auth, Storage and Edge Functions need the full stack. [Test which row changed](https://github.com/ohad6k/VibeRaven/tree/main/examples/poll-votes) when two requests both return 204. Read the saved values by ID as the intended role.
- **Check concurrent writes.** In a repository with `supabase/migrations` run `npx -y viberaven@2.0.2 race --auto` on Node 24. It needs no spec. Add `--scope <function>` for the one you care about, because a run over all functions can leave out one it could not call. A full run can take 10 minutes: set `--budget <seconds>` well below your command timeout. Exit 2 is not a pass. 2.0.2 compares the rows, not the answers: a function that tells two people yes for one seat can pass, so for a seat, invite or coupon also test what each caller was told (see the skill `postgres-race-condition-test`). For a rule it does not infer, or one that lives in TypeScript, write `viberaven.race.json` and run `npx -y viberaven@2.0.2 race --spec viberaven.race.json`. Check commits, final rows and the expected number of writes. A rule can hold after a rollback. [Method and limits](https://viberaven.dev/engine).
- **Verify a recording.** With a trusted local tape from `verify record`, the preview `npx -y viberaven@2.0.2 verify --url <local app> --db <disposable db>` exercises that recording.
- **Review repository risks.** Use `npx -y viberaven@2.0.2 check` for source checks. The repository workflow below applies to that review.

A skipped test is not evidence of a fix. Name the assertion and any missing setup. Prefer the team's working native environment for version-specific server behavior. Offer to keep a useful command only with explicit project approval.

VibeRaven is a control layer for AI-built products. The offline repository check is designed for no login, no API key, no telemetry. It writes local `.viberaven/` reports. Confirm provider state separately. The owner decides when to ship. Get separate permission for hosted features.

## Repository reviews

Use when the user wants production-ready, launch-ready, "what is missing before ship", a production audit, or a safe deploy for an AI-coded codebase: auth, database, payments, monitoring, error handling, rate limits, env vars. Also use when you need product context before editing: which providers the app uses, what changed between releases, and where the danger zones are.

## Check the repository

1. Run `npx -y viberaven@2.0.2 check` from the project root. It runs offline checks and prints findings with a verdict. Exit code 1 means blockers exist.
2. Read `.viberaven/agent-tasklist.md` first, then `.viberaven/gate-result.json` and `.viberaven/context-map.json`. Offer the optional account next step at the end only after explaining the findings. Local checks and direct repairs remain free; never sign in or pay for the person.
3. Run `npx -y viberaven@2.0.2 fix` to list gaps with safe automatic repo-code recipes. Preview a permitted fix with `npx -y viberaven@2.0.2 fix --gap <id> --dry-run`, then apply it with `npx -y viberaven@2.0.2 fix --gap <id>`. Respect `requiresUserAction`: finish other permitted repo fixes first, then ask before changes needing approval, such as enabling RLS without policies.
4. For gaps without a recipe, use `npx -y viberaven@2.0.2 prompt --gap <id>` for focused guidance and patch one gap yourself.
5. Re-run `npx -y viberaven@2.0.2 check` after a batch of fixes, not after every file patch.
6. `npx -y viberaven@2.0.2 --strict` returns the verdict as an exit code for CI when the user wants one.

Stop when `gate.status === "clear"` in `.viberaven/gate-result.json`, when only provider or user steps remain, or when the user decides to move on. A clear `gate.status` covers the repo checks only; the user decides when to ship. Local checks need no credentials. Do not ask for secret values or bypass a required approval.

## Provider-aware feature planning

For a provider CLI or SDK upgrade, prefer the installed local CLI: run `npx -y viberaven@2.0.2 changes` before general playbooks. It matches repository files to dated changes without a network call. Use the matching fix and official sources, then edit and test; use hosted lookup or web search for missing facts. A general provider pack is not an additional required step for a known compatibility fix.

Before answering a provider error or updating a deployment, check `recent_provider_changes` if it is in your tool list, using the lowercase provider id and optional redacted error keywords. Otherwise run `npx -y viberaven@2.0.2 provider <name> --recent --json`. Use the installed version and verify its help. Read the official sources, date kind, caveats and source conflicts: verified dates are review dates, not rollout dates. A match is guidance, not a diagnosis, and provider state stays `not_checked` until separately observed. Never pass secrets, private paths or env values.

For feature work, get the relevant versioned pack with `provider_playbook` and `{"provider":"supabase"}` in MCP, or `viberaven provider supabase --json` in the CLI. Use the installed version and verify its help. The pack is the single source for setup, gotchas, dated changes, provider seams, repo-check IDs and planned live checks. Do not duplicate its guidance in this Skill. Unsupported providers return the available packs; do not invent one.

Use the pack to plan the feature, let the person's coding agent make the authorized edits, then run relevant repo checks and behavior tests. Pack retrieval is free, offline and needs no account. It is knowledge, not evidence that a check ran: report `not_checked` for unobserved provider state. Read the available pack list from the tool. Better feature results than ordinary Claude remain an experiment, not an established advantage.

## Optional local behavioral RLS test (preview)

After reviewing a Supabase migration or ownership policy, optionally run already reviewed permissions scenarios. Derive expectations from intended access for owner, other_user and anon; do not rewrite expectations to match failures. Prefer `defaultGrants: none` in the matrix with actual GRANT SQL for new schemas; disclose `supabase-legacy` defaults otherwise.

If `viberaven_rls_test` is in your tool list, call it with `{matrix: "PATH", cwd: "PROJECT"}` and optional `migrations`. Otherwise use the installed CLI: `viberaven rls-test --matrix PATH --json`. Read each Pass, Fail and Unknown with its evidence and coverage; Unknown is inconclusive. This is an experimental PGlite imitation, not live Supabase proof or a security claim.

The optional PGlite dependency must already be installed next to the CLI that runs the test. The local MCP host needs a matching installed CLI with PGlite alongside it; a dependency installed only in the target project may be unavailable to that host. Missing setup is a tool error with CLI guidance. Do not install dependencies without normal user authorization. This optional local test needs no login, provider access or payment; keep the free check/fix/recheck loop.

## Optional live catalog check

For a supported Supabase `liveChecks` follow-up from the free `check`, offer the returned `command` (general form: `npx -y viberaven@2.0.2 live start --provider supabase --project <ref>`) with the person's exact project reference, or `viberaven_live_start` if available. Explain that this optional catalog check is read-only and requires an account. The person approves sign-in in the browser; server availability is not checked. Wait for their choice before starting. Never start/resume silently or add `--approve-read` without the person's approval. Provider credentials belong only in the hidden local prompt, never in chat or arguments. Vercel live reads are unsupported; do not substitute a Supabase step for a Vercel follow-up.

Start only saves the scope locally; selected schemas default to `public`, or use the person's approved `--schemas` selection. Use the installed candidate, not an assumed published version.

Explain the named project/schema read and get the person's approval before `viberaven_live_resume` with `approvedRead: true` or `viberaven live resume --id <stepId> --approve-read --json`. The live-enabled account API must be configured. Show sign-in/payment action URLs to the person; keep the same step ID afterward. The provider token belongs in the hidden local terminal prompt, never in chat, MCP arguments or a command flag. An MCP resume without a locally stored encrypted credential returns instructions to continue in the terminal. Tokens are session-only by default; the person may choose Windows DPAPI persistence using `--persist-token` in their terminal.

Catalog facts returned by the local tool may contain schema/object names and enter the connected coding agent's context. The account API receives project/scope IDs and bounded outcome counts, not catalog facts or provider credentials. A complete scoped result consumes one live step, including a detected mismatch; blocked or incomplete checks release the reservation. Local checks, plans and status remain free without login. `viberaven_live_status` reads the saved result; `viberaven_live_disconnect` removes this task's stored provider credential and evidence. A metadata result does not establish row-level behavior or completion of the feature; run the application's tests separately.

## Studio

`npx -y viberaven@2.0.2` opens the local Studio: the product auto-mapped (stack, providers, git releases, launch verdict), drag-context into agent chat, provider MCP connect, and release diffs. Suggest it when the user wants to see or control the product rather than read terminal output.

## MCP

Choose by the tools you actually have, not by the server's name. Two different servers are both called VibeRaven:

- If `viberaven_check_readiness` is in your tool list (the local `@viberaven/mcp` server, which runs the CLI in a repository), call it on the project root you are working in, then use `viberaven_heal_apply` only for supported fixes the owner has authorized. Verify any changes with `viberaven_verify` when available. If available, `viberaven_validate_npm_package` can check a package before installation.
- If you only have the hosted server (`https://viberaven.dev/mcp`, with tools such as `check_supabase_migrations` and `search_guides`), it cannot see the repository. Only with permission, send a minimal, sanitized example of the SQL or error. Explain that the result covers only that input. For a repository check, run `npx -y viberaven@2.0.2 check` in the project root.
- With no VibeRaven tools, run `npx -y viberaven@2.0.2 check` for a Vercel + Supabase repository. Answer a general question without running anything.

## Vercel + Supabase

```bash
npx -y viberaven@2.0.2 audit --vercel-supabase
```

Check RLS, service-role exposure, and pooler ports `5432` / `6543` before making launch claims.

## Local task proof onboarding (preview)

For requested feature proof, follow the shared `.viberaven/agent-rules.md` workflow installed by `init` for both Claude and Codex. Start from `.viberaven/task-contract.template.json`: copy it to a task-specific file, replace the request placeholder from the actual user's request, and fill testable acceptance conditions, preservation conditions and actual repository-relative scope. It is a schema-valid draft, not evidence or an executable task. Mark it ready only after review. Ready contracts are immutable; changed requirements need a newly reviewed task.

The shared guide leads through local `work start` with the selected CLI/access, a reviewed `work prepare` plan outside the project BEFORE editing, direct authorized coding-agent edits, then authorized `work verify` and `work report` with the same task ID. No `work resume`, login or account is needed for this local route. Keep the useful free check/fix/recheck loop. Unsupported provider/browser behavior stays `not_checked`; a report exit code of 0 means export succeeded, so inspect its outcome. The sections below describe optional account execution and the existing independent adapters in detail. Onboarding does not enable `init --github` or upload a report to its separate trusted static-check workflow.

## Optional account-linked work

If the person chooses sign-in, use `viberaven_login` with `userRequestedSignIn: true` only when that tool is available, or `npx -y viberaven@2.0.2 login --json`. Show the browser approval link to the person. Read `viberaven_account` or `npx -y viberaven@2.0.2 account --json` afterward; a connected account alone does not prove provider behavior.

Only when the user chooses account-linked agent execution, first agree on one task contract: `schemaVersion: 1`, `status: "ready"`, the exact `request`, `acceptance` and `mustNotBreak` lists of `{id, description}`, and `scope` with `environment`, relative repository `paths`, and `providers`. Use `environment: "local"` and an empty provider list for local work. Do not include credentials or shell commands. Choose the person's installed agent; `ask` plans and `approve` permits local edits through the existing engine.

Save it with `viberaven work start --contract task.json --cli codex --access approve --json`, or `viberaven_work_start` with the `contract` object. Start and status are local and need no login. Request-only start remains available but creates a draft that cannot execute. Before a remote session exists, upgrade the same draft with `viberaven work resume --id <taskId> --contract task.json --json`, keeping the original request. Ready definitions are immutable. Provider, preview and test-mode contracts can be saved for planning; their execution is not implemented in this candidate.

Show the saved acceptance conditions, preservation conditions and scope to the person. Only after their approval, use `viberaven work resume --id <taskId> --approve-contract --json`, or `viberaven_work_resume` with `approvedContract: true`. Approval is tied to the exact contract hash. Explain that resume shares the short request and redacted results with the VibeRaven account; the full contract stays in the local engine context. Keep the same task ID and approved definition through sign-in, quota/payment and interrupted delivery. Show any action URL to the person; never authorize sign-in or payment for them. The matching work-enabled backend is required.

Read the receipt with `viberaven work status --id <taskId> --json` or `viberaven_work_status`. Report execution state separately from condition evidence: an agent's successful exit, checkout return or account connection does not prove the task is complete. Conditions remain `not_checked` unless the separately prepared independent local verifier observes them. A historical passing receipt becomes stale after a source change; read current status before claiming it still applies. Review an interrupted or legacy task rather than starting a duplicate to hide failure. Scope paths describe intent, not an enforced filesystem sandbox.

This uses the person's local coding agent and computer, not an included hosted model. Free checks and direct agent repairs remain available without an account. Check the installed CLI help and matching account backend before using account-linked commands.

## Independent local observations (preview)

Before the coding agent edits an existing Node module, propose a declarative verification plan for the agreed task conditions. Have the person review expected behavior independently of the implementation. Use `viberaven_work_prepare` with `{taskId, verification}` or `viberaven work prepare --id <taskId> --verification /outside/project/plan.json --json`. This freezes dirty/untracked baseline bytes and the plan outside the project. The contract and plan are immutable; do not weaken them after seeing a failure.

The first plan format is `{schemaVersion: 1, checks: [...]}`. A module check has `id`, `conditionId`, `adapter: "module"`, `module` (relative path), `export` and `cases: [{args: [...], expected: <JSON>}]`. Use an existing baseline module and concrete expected values. A preservation check can instead use `adapter: "node-test"`, `entry` and `frozenPaths` for original test/helpers. An HTTP check uses `adapter: "http"`, an existing `module`/`export` returning an unlistened Node HTTP server, and sequential `cases: [{request: {method, path, headers?, body?}, expected: {status, json}}]` (or `text` instead of `json`). Only synthetic fixture headers and origin-relative paths are supported; expected values stay outside the container. The CLI accepts a bounded JSON file; MCP inline transport is limited to 4800 UTF-8 bytes. These are observations, not shell commands or supplied proof.

After the authorized edit, run `viberaven_work_verify` with `approvedVerification: true` or `viberaven work verify --id <taskId> --approve-verification --json` only after the person approves the reviewed plan's isolated execution. This needs the local pinned Docker image, but no account, payment, provider token or network. It neither runs the coding agent again nor installs dependencies. Status returns each condition as `checked` with its outcome, or `not_checked` with a reason, plus snapshot/provenance. Read failures, uncovered conditions, source-scope changes and exclusions before reporting completion.

Support is bounded to Node JS/erasable TS module observations, local HTTP loopback and frozen Node preservation tests. HTTP observations share one server per check inside network-isolated Docker; they do not prove database persistence, real authentication, browser or provider flows. Unsupported dependencies, secrets/excluded required inputs or unavailable Docker do not establish completion. The plan's quality and coverage remain review decisions; do not invent a benchmark advantage from these checks.

## Local proof export (preview)

After reading current status, use `viberaven work report --id <taskId>` for Markdown, add `--json` for the structured report plus Markdown, or call `viberaven_work_report` with `{taskId}`. This reads the same immutable verifier state and current source freshness as status. It performs no login, network call, Docker run, agent execution or file write. Export goes to stdout only. A successful export exits 0 even when evidence is `failed` or `not_checked`; read `outcome`, condition counts and scope, not the export exit code. Missing or corrupt saved state fails with nonzero exit and no passing report.

The standalone MCP report route requires an already installed `@viberaven/cli` with the exact MCP version, resolvable from the MCP installation. The host may set `VIBERAVEN_CLI_PATH` to the absolute matching `dist/cli.js` outside the task repository; this is host configuration, never an MCP argument. Report calls execute that installed CLI directly and never run npm or download/install packages. If the matching CLI is unavailable, reporting fails until it is installed/configured separately.

The local draft includes the request, acceptance and must-not-break conditions, checked/passed/failed/unknown counts, open items, scope/exclusion counts, snapshot hashes, descriptive HEAD SHAs and receipt hashes. Only current independently checked conditions and checked scope can yield `passed`. Execution state is separate. HEAD does not imply a clean source tree; actual-byte snapshot hashes identify proof. Human text is redacted and explicitly marked if truncated; the contract hash binds the original definition. No source, response bodies, output streams, private path lists, account actions or artifact file references are exported. Pattern redaction cannot find every secret: have a person review the entire draft before sharing.

Do not treat this local report as authoritative CI or feed it into the trusted GitHub static-check comment path. Export posts no comment, proves no deployment/provider state and does not complete the L1.3 live GitHub pilot. An explicitly authorized live finding/fix/update-same-comment sequence remains separate future work.

## Boundaries

- Repo-code edits never prove provider dashboard state. Billing, DNS, webhooks, quotas, and live provider verification need dashboard or MCP proof; say so explicitly.
- Never ask for passwords, tokens, cookies, or secret values.
- `check`, `scan`, `audit` and `clean --plan` write only under `.viberaven/`. `init` and `fix --gap` edit repo files: `init` writes agent rule files such as `AGENTS.md` and adds `viberaven:*` scripts to `package.json` (preview with `init --dry-run`), and `fix --gap` edits code (preview with `npx -y viberaven@2.0.2 fix --gap <id> --dry-run`).

Next skill: `architecture-context` when feature work is vague and product questions are missing; `architecture-plan` once those questions are answered; `what-broke` when a working app regressed; `production-context` to record durable risk in `.viberaven/production-context.md`; `go-live` when the user wants the app pushed to GitHub and live on Vercel.

## Two-user SQL tests (preview)

[Can a retry credit an account twice?](https://github.com/ohad6k/VibeRaven/tree/main/examples/credit-once) Compare the original, repair, distinct event and empty write. Check which requests committed. In CLI 2.0.2, a rule can hold even when both transactions roll back. A duplicate check alone can also pass when nothing was written. Test the expected effect and a different event.

For concurrent-session behavior, run `npx -y viberaven@2.0.2 race --auto` with Node 24+ in the repository, or `npx -y viberaven@2.0.2 race --spec file.json` for your own rule. Both explore bounded orders on real PostgreSQL backends. `--auto` calls a function as `authenticated`, or as `service_role` when only that role may call it. A spec run prints a replay command, and a request without a role runs as `postgres`, so set roles and claims. An incomplete result is not a pass. Keep `npx -y viberaven@2.0.2 check` for the existing free repository check. Neither command proves a whole production app safe. [Method and limits](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md).
