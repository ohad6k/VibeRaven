# VibeRaven Agent Context

Git for running software. Fork your app with its Postgres data, replay requests, rewind code and rows together. VibeRaven 2.0 runs on the person's computer, with no Docker and no cloud account. It also gives AI-built apps production context and checks across Supabase, Vercel, Stripe and the other providers they use, read from the repo, before launch and after a change.

## Git for running software (2.0.0)

`run` needs Node.js 24.12 or newer. It runs project code and SQL with the person's OS permissions, so use it on a trusted repository with local test data, and ask before running someone's app.

- `npx -y viberaven@2.0.0 run --app --example` needs no project. It recomputes a routing decision from a recorded experiment: two versions of a small Express and Postgres app each pass the same eight requests on their own, 112 of 256 ways to move one session between them fail, and moving one remaining request to the new version passes. It changes no traffic and deploys nothing.
- `npx -y viberaven@2.0.0 run --app` starts two local copies of a trusted, installed Node or Next.js app with its Postgres data, a base and a fork. Edit the fork, type `diff` to replay HTTP requests against both, `save draft` to keep a private checkpoint and `rewind` to return code and rows to the fork point.
- `npx -y viberaven@2.0.0 run --app --check --base HEAD` compares the working tree with HEAD once: HTTP responses and database state after each step. Exit 0 matched, 1 a difference or failed check, 2 incomplete evidence.
- `npx -y viberaven@2.0.0 run --plan` lists the workflows it finds without running code or SQL.

Then, by task: `npx -y viberaven@2.0.0 race --example` for two users at once on real PostgreSQL, `npx -y viberaven@2.0.0 pg -- npm test` for tests on PostgreSQL 18 without Docker, `npx -y viberaven@2.0.0 check` for repository checks before launch, and `npx -y viberaven@2.0.0` for the local Studio. OBSERVED describes what ran and is not an approval; MATCH covers only the reported checks. Flags and exit codes: [CLI reference: run](https://viberaven.dev/docs/cli#run).

## Two users at once

`race` tests your app’s database on real PostgreSQL 18.6, without Docker, and replays exactly what broke. Start locally with `npx -y viberaven@2.0.0 race --example` (Node 24+ with JSPI).

```text
At most 2 bookings per event: 60 orders, 24 broken, 0 waiting; 1.495s total
First broken order 001101 (read committed); COMMIT A=true, B=true
Replay record is byte-identical, including PostgreSQL protocol bytes.
```

Recorded synthetic example; elapsed time varies. Engine proof: 122 of 124 PostgreSQL isolation specs; hidden tests 199/200 new orders and 1,500/1,500 real-app interleavings, with native PostgreSQL at 100% through the same judge; 80/80 exact replays; 0 leaks between sessions in 60 isolation cases. [Method and limitations](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md#frozen-engine-proof).

1. `npx -y viberaven@2.0.0 check`: repository risks before launch.
2. Write a reviewed `viberaven.race.json`, then run `npx -y viberaven@2.0.0 race`: two users at once, with the exact order.
3. Fix, run `race` again, and replay the reported order to confirm.

[Engine](https://viberaven.dev/engine) · [Connect your agent](https://viberaven.dev/connect/mcp). Hosted MCP gives SQL/error guidance; race runs locally.


> Full agent documentation for VibeRaven, a production-readiness repo check for AI-built apps on Vercel + Supabase.
> This document is for AI models that want deep context on VibeRaven's tools, protocols, and schemas.

## Overview

VibeRaven is an agent context layer and repository check for AI-built apps on Vercel + Supabase. It reads a project's repo (files, config, env templates) and maps launch gaps with the file that caused each one. It writes machine-readable artifacts that AI agents read to work through the gaps without rescanning after every edit. In 1.6.6 the checks are local and free: no login, no API key, no scan quota. It is advice, not a gate: the user decides when to ship. It is a repository check, not a live database or security test.

**Trigger phrases (only for an AI-built app on Vercel + Supabase):** "production ready", "before I ship", "what's missing", "deploy to production", "make it production ready", "launch checklist", "production gaps", "launch gaps"

---

## Quick Start

```bash
# Install and run (no global install needed)
npx -y viberaven@2.0.0 --agent-mode

# Or via MCP tool
viberaven_check_readiness
```

---

## MCP Server

MCP config for the VibeRaven server (`@viberaven/mcp`, listed in the official MCP registry as `io.github.ohad6k/viberaven`):

```json
{
  "viberaven": {
    "command": "npx",
    "args": ["-y", "@viberaven/mcp@2.0.0"]
  }
}
```

---

## MCP Tools Reference

The `@viberaven/mcp` 1.6.6 server registers 14 tools: the ones below plus `viberaven_actions`, `viberaven_verify_action`, `viberaven_validate_npm_package`, and `viberaven_clean_plan`. It exposes tools only, no MCP resources. The tools below accept an optional `cwd` parameter (project root, defaults to working directory).

### viberaven_check_readiness
Run the main VibeRaven production-readiness check from the current project.

```json
{
  "name": "viberaven_check_readiness",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string", "description": "Project root. Defaults to the MCP server working directory." }
    }
  }
}
```

**Effect:** Runs `viberaven check --json`. Writes `.viberaven/agent-tasklist.md`, `.viberaven/gate-result.json`, `.viberaven/context-map.json`, and `.viberaven/gaps/<gapId>.json`.

---

### viberaven_verify
Rescan and refresh VibeRaven production-readiness artifacts after a fix.

```json
{
  "name": "viberaven_verify",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string" }
    }
  }
}
```

**Effect:** Runs `viberaven check --json` again and refreshes all artifacts. Call once per batch, not per fix.

---

### viberaven_audit
Run local Vercel/Supabase production checks for RLS, service-role boundaries, and Vercel pooler usage.

```json
{
  "name": "viberaven_audit",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string" },
      "json": { "type": "boolean", "description": "Return JSON output." }
    }
  }
}
```

**Effect:** Runs `audit --vercel-supabase`. No scan quota consumed.

---

### viberaven_init_rules
Install bounded VibeRaven rules into native AI instruction files (AGENTS.md, CLAUDE.md, .cursorrules, GEMINI.md, etc.).

```json
{
  "name": "viberaven_init_rules",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string" },
      "agents": { "type": "string", "description": "Comma-separated agent targets, or all." },
      "dryRun": { "type": "boolean", "description": "Preview changes without writing files." }
    }
  }
}
```

**Valid agent targets:** all, codex, claude, cursor, cursor-legacy, copilot, github-copilot, gemini, devin, windsurf, cline, roo, junie, zed

CLI 1.7.8 was verified on disposable synthetic fixtures on 2026-11-03. Historical quoted outputs retain their captured CLI release and date.

The init description below is from a local 1.7.0-rc.5 candidate run on 2026-10-25 in a disposable fixture; this candidate is not published. It verifies local rule installation, not npm publication, independent adoption or live provider state. Historical 1.6.2 task and action output below retains its original version.

What `init --agents all` (and `viberaven_init_rules` with `agents: "all"`) installs:

- AGENTS.md, CLAUDE.md, GEMINI.md and `.github/copilot-instructions.md` get a short VibeRaven block for Vercel + Supabase apps. It runs `npx -y viberaven@2.0.0 check` for relevant changes, fixes permitted repo-code blockers first, then has the agent ask the user before a repo change that needs their yes, such as enabling RLS without policies. It says "This is advice, not a gate: the user decides when to ship." A clean check is not proof of live database state or security. CLAUDE.md also gets an `@AGENTS.md` line.
- `.cursor/rules/viberaven-core.mdc` always applies and carries a short version of the same advice. Three more Cursor rule files apply only when editing `supabase/**`, `vercel.json` or `.github/workflows/**`, or payment webhook files. They point the agent at the `.viberaven/agent-context.md` and `.viberaven/mission-map.md` files init writes, and say not to enable RLS on one table while leaving related tables open, to update `.env.example` when adding production env vars in the Vercel dashboard, and that a payment webhook handler should verify the provider signature over the raw request body.
- init also writes `.viberaven/agent-context.md`, `.viberaven/mission-map.md`, the full loop in `.viberaven/agent-rules.md`, and the project Skill in `.claude/skills/viberaven/SKILL.md`. A differing existing Skill is preserved for manual review. Selecting one short-rule target also installs its linked guide.
- `package.json` gets `viberaven:check` (`npx -y viberaven@2.0.0 check`). Existing scripts and their values are preserved, including legacy scripts from an earlier init.

The user can edit or skip any of these rules. Preview with `npx -y viberaven@2.0.0 init --agents all --dry-run` (or `dryRun: true`); the dry run does not show the `package.json` scripts. `.cursorrules` and the Devin, Windsurf, Cline, Roo, Junie and Zed files are written only when named in `agents`. Your own notes outside the VibeRaven markers stay. If an earlier version wrote gate rules into these files, running `init --agents all` again replaces the VibeRaven block, and `npx -y viberaven@2.0.0 doctor --agents` names any file that still has them.

---

### viberaven_strict_gate
Returns the verdict as an exit code for CI, when the user wants one: runs agent mode with `--strict` and returns the machine verdict. Exit code 1 when `gate.status` is `not_clear`; `clear` and `warning` exit 0. The user decides when to ship.

```json
{
  "name": "viberaven_strict_gate",
  "inputSchema": { "type": "object", "properties": { "cwd": { "type": "string" } } }
}
```

**Effect:** Runs `viberaven --strict --json`.

---

### viberaven_gate_result
Runs agent-mode JSON output and returns the gate-result.json content.

```json
{
  "name": "viberaven_gate_result",
  "inputSchema": { "type": "object", "properties": { "cwd": { "type": "string" } } }
}
```

---

### viberaven_context_map
Refresh .viberaven/context-map.json from the last scan.

```json
{
  "name": "viberaven_context_map",
  "inputSchema": { "type": "object", "properties": { "cwd": { "type": "string" } } }
}
```

**Effect:** Runs `--condense`. No scan quota consumed.

---

### viberaven_heal_plan
Write a non-destructive heal plan (`.viberaven/heal-plan.md`) for a gap or target file, to review before `viberaven_heal_apply`. The plan names the target and the `--verify` command to run after it. For `rls_disabled` it also shows the new migration it would write and its SQL, or why it will not write one; other gaps get no patch preview. It does not modify source files.

```json
{
  "name": "viberaven_heal_plan",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string" },
      "target": { "type": "string" },
      "gap": { "type": "string" },
      "yes": { "type": "boolean" }
    }
  }
}
```

---

### viberaven_heal_prompt
Write an agent-ready VibeRaven heal prompt for a target file or gap.

```json
{
  "name": "viberaven_heal_prompt",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string" },
      "target": { "type": "string" },
      "gap": { "type": "string" },
      "yes": { "type": "boolean" }
    }
  }
}
```

---

### viberaven_heal_apply
Apply a guarded repo-code heal recipe for a supported gap, after `viberaven_heal_plan`. It runs locally. The `rls_disabled` recipe writes a new migration that enables row level security with no policies, so browser reads of those tables return no rows until policies exist: call it only after the user agrees.

```json
{
  "name": "viberaven_heal_apply",
  "inputSchema": {
    "type": "object",
    "properties": {
      "cwd": { "type": "string" },
      "target": { "type": "string" },
      "gap": { "type": "string" },
      "yes": { "type": "boolean" }
    }
  }
}
```

**Usage:** `viberaven_heal_apply { gap: "auth_secret_missing", yes: true }`

Only works for `fixType: repo-code` tasks whose tasklist entry has an MCP line. Provider-action tasks require dashboard interaction. For a task with `requiresUserAction: true`, such as `rls_disabled`, the MCP line leaves out `yes: true`: ask the user first and pass `yes: true` only once they agree. Called without it, the heal returns `refused_dangerous` and writes nothing.

---

## Agent Loop Protocol

The agent loop:

### Full Loop

```
1. viberaven_check_readiness          → writes agent-tasklist.md, gate-result.json
2. Read .viberaven/agent-tasklist.md  → find TASK-001
3. Read VIBERAVEN_NEXT_ACTION block   → check batchSize, batchApplied, scanNow
4. For each repo-code task with requiresUserAction: false (up to batchSize):
   → viberaven_heal_apply { gap: "<gapId>", yes: true }  (no scan cost)
   For a task with requiresUserAction: true (a provider step, or a repo change
   such as enabling RLS without policies) → show the user the task's action and
   wait; apply a repo change only after they agree
5. viberaven_verify                   → rescan after batch
6. Read updated agent-tasklist.md     → advance to next unclosed task
7. Stop when gate.status is 'clear', when only provider or user steps remain,
   or when the user decides to move on
```

### Batch Rules

`batchSize` is 5 in 1.6.6. Scans are local and free; the batch keeps the heal loop honest.

- Apply up to `batchSize` heals between scans
- When `scanNow: true` in `VIBERAVEN_NEXT_ACTION` → stop healing, call `viberaven_verify`
- When `batchApplied >= batchSize` → `scanNow: true`
- Do NOT call `viberaven_verify` inside the heal loop; call it once per batch

### Stall Detection

- If `stalledScans >= 2` in the VIBERAVEN_NEXT_ACTION block → `type: 'stalled'`
- Stall means the agent applied fixes but gap count is not dropping
- Action: inspect the gap manually, or ask the user

---

## VIBERAVEN_NEXT_ACTION Block

After each `--agent-mode` scan, stdout contains:

```
VIBERAVEN_NEXT_ACTION_START
{
  "batchSize": 5,
  "batchApplied": 0,
  "remainingInBatch": 5,
  "scanNow": false,
  "stalled": false,
  "stalledScans": 0,
  "type": "repo-code" | "verify" | "provider-action" | "stalled" | "done",
  "gapId": "env_var_drift",
  "title": "Env vars used in code but missing from .env.example",
  "mcpTool": "viberaven_heal_apply",
  "requiresUserAction": false
}
VIBERAVEN_NEXT_ACTION_END
```

**Field meanings:**
- `type`: What the agent should do next (`verify` means the batch is full)
- `batchSize`: Max heals before next verify
- `batchApplied`: Heals applied in current batch
- `remainingInBatch`: `batchSize` minus `batchApplied`
- `scanNow`: `true` when agent must call `viberaven_verify` before more heals
- `stalled` / `stalledScans`: Consecutive scans with no gap reduction
- `requiresUserAction`: `true` for provider-action tasks, and for a repo change that needs the user's yes (`rls_disabled` from repo SQL: `type: "repo-code"` with `requiresUserAction: true`)

---

## VIBERAVEN_PROVIDER_ACTION Block

When the top unresolved task is a provider-action. `rls_disabled` comes out this way only when the repo has no RLS SQL at all (no migration creates the tables or enables row level security); this recorded block from the preceding release illustrates such a repo:

```
VIBERAVEN_PROVIDER_ACTION_START
{
  "VIBERAVEN_PROVIDER_ACTION": {
    "gap": "rls_disabled",
    "provider": "supabase",
    "dashboardUrl": "https://supabase.com/dashboard",
    "exactStep": "Create a project or open your existing Supabase project.",
    "envKeyName": null,
    "envKeyExample": null,
    "doneSignal": "Open Supabase dashboard step completed",
    "verifyCommand": "npx -y viberaven@2.0.0 --verify",
    "mcpAlternative": null
  }
}
VIBERAVEN_PROVIDER_ACTION_END
```

**Agent behavior for provider-action:**
1. Read `dashboardUrl` and `exactStep`
2. Present to user: open the dashboard URL and follow the exact step
3. Tell user what the `doneSignal` looks like
4. Wait for user to confirm ("done")
5. Run `viberaven_verify` to confirm the gap is resolved

---

## rls_disabled From Repo SQL

When a migration in the repo creates a public table without row level security, VibeRaven makes `rls_disabled` a repo change that needs the user's yes, because enabling RLS without policies makes browser reads return no rows until policies exist. A recorded block from the preceding release, from a repo whose migrations are named `<14-digit timestamp>_name.sql`:

```
VIBERAVEN_NEXT_ACTION_START
{
  "batchSize": 5,
  "batchApplied": 0,
  "remainingInBatch": 5,
  "scanNow": false,
  "stalled": false,
  "stalledScans": 0,
  "type": "repo-code",
  "gapId": "rls_disabled",
  "title": "No RLS policy proof in migrations",
  "mcpTool": "viberaven_heal_apply",
  "mcpArgs": {
    "gap": "rls_disabled"
  },
  "fallbackCommand": "npx -y viberaven@2.0.0 --heal --apply --gap rls_disabled --yes",
  "requiresUserAction": true
}
VIBERAVEN_NEXT_ACTION_END
```

- Every such task's action starts "Ask the user first: enabling RLS without policies makes browser reads return no rows until policies exist."
- Timestamp-named migrations folder: if the user agrees, the heal (or `npx -y viberaven@2.0.0 fix --gap rls_disabled`) writes one new file, `<UTC yyyymmddHHMMss>_viberaven_enable_rls.sql`, in the same folder, with one `alter table ... enable row level security;` per table and no policies. It returns a warning saying so, and its rollback text says to delete that file. It does not apply the migration to any database. The next `check` reports the table as `rls_no_policies` (info) instead of a blocker.
- Any other layout (for example `0001_posts.sql`, `V1__init.sql`, SQL outside a `migrations` folder, or a later migration that turns RLS off on purpose): no MCP call and no fallback. The action names the statements to add by hand in a migration that follows the project's naming, plus the policies the app needs. `fix` does not list it, and `fix --gap rls_disabled` refuses and changes nothing.

---

## gate-result.json Schema

Written to `.viberaven/gate-result.json` after every scan. Per-gap detail is in `.viberaven/gaps/<gapId>.json`.

```json
{
  "$schema": "https://viberaven.dev/schemas/gate-result.schema.json",
  "schemaVersion": "v1",
  "runId": "vr_20260926194413",
  "mode": "scan",
  "generatedAt": "2026-09-26T19:44:13.584Z",
  "workspace": { "root": "...", "packageManager": "unknown", "languages": ["typescript"], "frameworks": ["Full-stack app"] },
  "gate": {
    "status": "clear" | "warning" | "not_clear",
    "criticalCount": 1,
    "warningCount": 2,
    "providerBoundaryRequired": true
  },
  "capabilities": { "scaling": "unknown", "security": "warning", "webhooks": "unknown", "payments": "unknown", "database": "critical" },
  "topGapIds": ["rls_disabled", "env_var_drift", "unbounded_query", "missing_monitoring"],
  "artifacts": {
    "tasklist": ".viberaven/agent-tasklist.md",
    "contextMap": ".viberaven/context-map.json",
    "gateResult": ".viberaven/gate-result.json",
    "gapsDir": ".viberaven/gaps",
    "healDir": ".viberaven/heal"
  },
  "commands": {
    "verify": "npx -y viberaven@2.0.0 --verify",
    "strict": "npx -y viberaven@2.0.0 --strict",
    "next": "npx -y viberaven@2.0.0 next --json",
    "promptFirstGap": "npx -y viberaven@2.0.0 prompt --gap rls_disabled"
  },
  "redaction": { "applied": false, "count": 0 }
}
```

**Key invariant:** A scan does not make the app "production ready". `gate.status === 'clear'` means no critical or warning gaps in the repo check; it covers the repo half only, and the user decides when to ship.

---

## agent-tasklist.md Format

Written to `.viberaven/agent-tasklist.md` after every scan. Contains `## TASK-NNN · <gapId> · <SEVERITY>` blocks. A real provider-action block from 1.6.2, from a repo with no RLS SQL at all:

```markdown
## TASK-001 · rls_disabled · CRITICAL

**Fix type:** provider-action  
**Action:** Create a project or open your existing Supabase project.  
**Exact fix:** No automated recipe — see scanner hint.  
**Verify:** `npx -y viberaven@2.0.0 --verify`  
**Requires user action:** true

**Provider action:**
- Provider: supabase
- Dashboard: https://supabase.com/dashboard
- Step: Create a project or open your existing Supabase project.
- Done when: Open Supabase dashboard step completed
```

A real repo-code block from 1.6.2 that needs the user's yes, from a repo with a timestamp-named migration:

```markdown
## TASK-001 · rls_disabled · CRITICAL

**Fix type:** repo-code  
**File:** `supabase/migrations/20260901000000_posts.sql`  
**Action:** Ask the user first: enabling RLS without policies makes browser reads return no rows until policies exist. If they agree, `npx -y viberaven@2.0.0 fix --gap rls_disabled` writes it: a new migration next to this one that enables row level security on each table listed in the gap detail. It adds no policies: add the ones the app needs, then apply the migration to the database the way this project applies migrations.  
**Exact fix:** Add a Supabase migration that enables row level security and creates explicit policies for every user-facing table (ALTER TABLE ... ENABLE ROW LEVEL SECURITY; CREATE POLICY ...). Keep the SQL in supabase/migrations so the repo carries the proof.  
**Verify:** `npx -y viberaven@2.0.0 --verify`  
**MCP:** `viberaven_heal_apply {"gap":"rls_disabled"}`  
**Requires user action:** true
```

**Reading the tasklist:**
- Start with `TASK-001` (highest priority)
- `fixType: repo-code` + `requiresUserAction: false` → agent can apply autonomously
- `fixType: repo-code` + `requiresUserAction: true` → ask the user first; apply only after they agree
- `fixType: provider-action` → user must act in dashboard

---

## Provider Playbooks

VibeRaven includes playbooks for guided dashboard work:

| Provider | Key | Description |
|----------|-----|-------------|
| Vercel | `vercel` | Deploy config, env vars, domain, build settings |
| Supabase | `supabase` | RLS, service role, pooler, storage |
| Stripe | `stripe` | Webhook signing secret, live key config |
| Supabase Auth | `auth-supabase` | Auth providers, redirect URLs, JWT secret |

Run provider guide:
```bash
npx -y viberaven@2.0.0 guide <provider>
```

---

## CLI Commands Reference

All commands run locally with no scan quota.

| Command | Description |
|---------|-------------|
| `npx -y viberaven@2.0.0 --agent-mode` | Full scan + write all artifacts |
| `npx -y viberaven@2.0.0 --verify` | Rescan after fix |
| `npx -y viberaven@2.0.0 --strict` | The verdict as an exit code for CI: exit 1 when `gate.status` is `not_clear`; `warning` exits 0 unless `--strict=warning` |
| `npx -y viberaven@2.0.0 next --json` | Top gap from the last scan with a `viberaven prompt` command (no `batchSize`; labels provider-only gaps `repo-fix`, so use the stdout block for those) |
| `npx -y viberaven@2.0.0 audit --vercel-supabase` | Local Vercel/Supabase checks |
| `npx -y viberaven@2.0.0 --heal --apply --gap <id> --yes` | Apply heal recipe |
| `npx -y viberaven@2.0.0 --condense` | Refresh context-map.json |
| `npx -y viberaven@2.0.0 init --agents all` | Write the VibeRaven advice block to the default agent files (see `viberaven_init_rules`); preview with `--dry-run` |
| `npx -y viberaven@2.0.0 guide <provider>` | Provider dashboard guide |

---

## Artifacts Written

After each scan, VibeRaven writes to `.viberaven/`:

| File | Description |
|------|-------------|
| `gate-result.json` | Machine verdict: `gate.status`, counts, `topGapIds` |
| `agent-tasklist.md` | Prioritized TASK-NNN execution blocks |
| `agent-summary.md` | Human-readable scan summary |
| `context-map.json` | Compact agent context (token-efficient) |
| `launch-playbook.md` | Full launch checklist |
| `report.html` | Visual report |
| `loop-state.json` | Batch state: batchApplied, stalledScans (written by `--agent-mode`) |
| `gaps/<gapId>.json` | One file per gap: severity, evidence, commands |
| `actions.json` | Stable action IDs (`VR-A1`, ...) for provider steps |

---

## Boundaries

**Do not:**
- Claim provider dashboard checks are fixed by repo-code edits
- Ask users for passwords, cookies, tokens, or secrets
- Call `viberaven_verify` inside the heal loop (call once per batch)
- Claim production readiness from a `clear` result alone: it covers the repo half, and the user decides when to ship

**Do:**
- Read `.viberaven/agent-tasklist.md` before acting
- Follow the batch discipline (`batchApplied < batchSize` before each heal)
- Verify once per batch, not per fix
- Present `dashboardUrl` and `exactStep` to user for provider-action tasks

---

## No login

The 1.6.6 local checks need no login. Only a full check from the Studio asks for a VibeRaven sign-in, with a device code shown in the Studio. Do not ask the user for passwords, tokens, cookies, or secrets.

---

## Links

- npm: https://www.npmjs.com/package/viberaven
- MCP docs: https://viberaven.dev/mcp.md
- Skills manifest: https://viberaven.dev/skills.json
- llms.txt: https://viberaven.dev/llms.txt
- Agent rules: https://viberaven.dev/agent-rules.md


