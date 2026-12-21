# VibeRaven Agent Skills

Use VibeRaven with a coding agent to test database changes and compare app versions. Review each workflow before enabling it. The offline repository check is designed for no login, no API key, no telemetry. Local checks can create files. Hosted checks and provider operations have separate data and permission requirements.

Pick one skill for the job. Use `viberaven` to decide what to verify, `postgres-test-without-docker` for tests that need an isolated database, and `api-regression-diff` to compare app behavior across versions. [Start with an example](../docs/test-with-an-agent.md) without adding a skill.

Review the selected skill and get the project owner's permission before installing it. The commands below are alternatives.

```bash
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill api-regression-diff
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill vercel-supabase-launch-check
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill viberaven
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill postgres-test-without-docker
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill postgres-race-condition-test
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill stripe-webhook-idempotency-test
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill stripe-webhook-event-ordering-test
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill supabase-rls-permission-denied
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill architecture-context
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill architecture-plan
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill what-broke
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill production-context
npx -y skills@1.7.0 add ohad6k/VibeRaven --skill go-live
```

## The skills

**`api-regression-diff`**: Git for running software. Forks a trusted Node or Next.js app with its Postgres data, replays the same requests on both versions and rewinds code and rows together, with `npx -y viberaven@2.0.2 run --app`. Starts from `npx -y viberaven@2.0.2 run --app --example`, which needs no project.

**`vercel-supabase-launch-check`**: the pre-launch entry point. Triggers on the questions people actually ask before shipping a Vercel + Supabase app (tables missing RLS, a leaked service role key, env vars that differ in production, a Stripe webhook failing after deploy), runs the free local check, and explains each finding without calling the app secure.

**`viberaven`** helps you choose between an app comparison, database tests, concurrency checks and a repository review. Start with the project's existing tests. Ask before adding a package or a project rule.

**`postgres-test-without-docker`**: tests and migrations on real PostgreSQL without Docker. Wraps the command as `npx -y viberaven@2.0.2 pg -- <command>`: PostgreSQL 18 in memory with one backend per connection, `DATABASE_URL` set for that command, stopped when it exits.

**`postgres-race-condition-test`**: two users at once. Runs two transactions in every order on a local PostgreSQL and shows the order that double-books a seat or oversells an item.

**`stripe-webhook-idempotency-test`**: the same webhook event delivered twice. Shows whether a customer is credited twice and tests the fix, without a Stripe key.

**`stripe-webhook-event-ordering-test`**: a late, older webhook event. Shows whether it can overwrite a newer subscription status, and checks the fix before it lands.

**`supabase-rls-permission-denied`**: separates a missing grant from a failing RLS policy and gives the smallest fix for the caller's role.

**`architecture-context`** — the question gate. For vague feature work, asks the missing low-level product questions before any edit, then hands the answers to `architecture-plan`.

**`architecture-plan`** — the plan gate. Turns answered product questions plus repo evidence into a file-based workstream architecture plan before implementation.

**`what-broke`** — version context. Stops agents from patching blind when a working app regressed. Builds release context from git tags, diffs, and changelogs, then connects the change to provider reality (database, storage, deployment, runtime).

**`production-context`** — production memory. Keeps a compact `.viberaven/production-context.md` of boundaries, incidents, migrations, and fragile paths so the next agent action starts from what is dangerous, not just what exists.

**`go-live`** — the launch path. Takes a local app from repo state to GitHub remote to Vercel deployment with explicit build, push, deployment, and live-URL proof.

Each skill can end with `Next skill:`; continue with that skill unless user input, auth, or provider proof is required.

## The loop agents follow

```bash
npx -y viberaven@2.0.2 check          # offline checks, 🔴/🟡/⚪ verdict, CI exit codes
npx -y viberaven@2.0.2 fix            # list gaps with safe automatic recipes
npx -y viberaven@2.0.2 fix --gap <id> # apply one recipe
npx -y viberaven@2.0.2 --strict       # the verdict as an exit code for CI, if you want one
```

Agents read `.viberaven/agent-tasklist.md`, `.viberaven/gate-result.json`, and `.viberaven/context-map.json`, fix one repo-code gap, then re-run `check`. Scans are local and free.

For Vercel + Supabase launch checks:

```bash
npx -y viberaven@2.0.2 audit --vercel-supabase
```
