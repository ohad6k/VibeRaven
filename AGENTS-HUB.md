# Use VibeRaven with a coding agent

## Start with a test you can check

VibeRaven compares HTTP responses and database state after each request. If your suite already runs on a suitable disposable database, keep it. For a local alternative, review the code and get permission before fetching packages, running scripts or applying migrations. Use trusted projects and synthetic data. Keep production credentials out of the environment.

- **Two versions return 200. Did they save the same data?** In a standalone copy of [the two-request example](examples/same-response), follow the setup steps and run `npm run demo` with Node.js 24.12+ and Git. The 30-day defect appears on the second request. A difference tells you where to look. The business rule tells you which version is correct.
- **Database tests skipped?** Find the variable your tests read. For `TEST_DATABASE_URL`, try `npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test` on Node.js 24+. Confirm the intended assertions ran. Other names, such as `DIRECT_URL` and `POSTGRES_URL`, keep their values and can still reach your real database. [Check them first](https://github.com/ohad6k/VibeRaven/blob/main/docs/pg.md#other-database-variables-keep-their-values). For a queue, the [two-worker example](examples/postgres-queue) checks whether a second worker can commit while the first holds a lock.
- **Testing a Supabase policy?** Use `npx -y viberaven@2.0.2 pg --supabase -- npm test` in a trusted project with reviewed migrations. Check a visible row and a forbidden row. The local REST subset excludes hosted Auth, Storage, Realtime and Edge Functions. With migrations present, review `supabase/seed.sql` or use `--no-seed` to skip automatic loading.

[Choose a test and keep a working command with permission](docs/test-with-an-agent.md). A one-off check requires no permanent instructions.

## Two users at once

On a local machine with Node.js 24+ and JSPI, `npx -y viberaven@2.0.2 race --example` tries a fixed set of statement orders on PostgreSQL 18.6. Only the tested orders and declared rule are covered. Replaying a failing order checks a particular interleaving. This does not establish the frequency of an incident in production.

```text
At most 2 bookings per event: 60 orders, 24 broken, 0 waiting; 1.495s total
First broken order 001101 (read committed); COMMIT A=true, B=true
Replay record is byte-identical, including PostgreSQL protocol bytes.
```

This output comes from a synthetic example. Timing varies. For your own case, review the SQL and invariant in `viberaven.race.json`, run `npx -y viberaven@2.0.2 race`, then test the repair against the reported order. Review the [method and limitations](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md#frozen-engine-proof) before interpreting the result.

[Did the right row change?](https://github.com/ohad6k/VibeRaven/tree/main/examples/poll-votes) In this local Supabase RLS test, two requests return 204. Check the open and closed polls by ID. Reverse the policy to make the test fail.

[Can a retry credit an account twice?](https://github.com/ohad6k/VibeRaven/tree/main/examples/credit-once) Compare the original, repair, distinct event and empty write. Check which requests committed. In CLI 2.0.2, a rule can hold even when both transactions roll back. A duplicate check alone can also pass when nothing was written. Test the expected effect and a different event.

[Engine](https://viberaven.dev/engine) · [Connect your agent](https://viberaven.dev/connect/mcp). Hosted MCP can test supplied SQL in an offline database. The local CLI runs a reviewed test against project migrations.


## Review a repository

For a local review of repository files with Node.js 20+, run `npx -y viberaven@2.0.2 check` in the selected folder. It can write a local report under `.viberaven/`. A repository check alone cannot show how a live service behaves.

If the owner wants project instructions, preview the supported writers with `npx -y viberaven@2.0.2 init --agents all --dry-run`. Review the proposed files and choose only the intended clients with the owner before making changes.

## Agent matrix

**CLI fallback** below always means the exact command `npx -y viberaven@2.0.2 check`, run in the agent's repository terminal if it provides one. This is the release command, not a claim of native integration. **Local MCP command** always means `npx -y @viberaven/mcp@2.0.2`, configured as a stdio server in the client. Do not launch it as a one-shot checker.

Client-specific commands from the research are candidates unless current public package metadata also confirms them. No client is marked fresh-install tested here. Marketplace acceptance is unverified throughout.

| Agent | Exact current entry or honest fallback | Files / connection and status |
|---|---|---|
| Claude Code | `/plugin marketplace add ohad6k/VibeRaven`, then `/plugin install viberaven@viberaven-plugins`; CLI fallback | Public marketplace source contains this plugin name. Repo source install, not proof of vendor-directory acceptance. Also supports local MCP configuration. |
| Claude Desktop | Local MCP command in Desktop's local MCP configuration | Use stdio configuration where supported. Hosted connector is a different route. No Claude Code plugin parity assumed. |
| GitHub Copilot | CLI fallback; local MCP command in VS Code MCP settings | `.vscode/mcp.json`; repository instructions in `.github/copilot-instructions.md`. No dedicated Marketplace install claim. |
| ChatGPT | No shell command assumed. Add remote URL `https://viberaven.dev/mcp` through the client's custom MCP app/connector settings where enabled | Public Gemini manifest supplies this URL for read-only guides. Endpoint protocol/auth not smoke-tested here; not a local-repository engine connection or proof of a public app listing. |
| Codex | CLI fallback; inspect `/plugins` for source/plugin options available in that client | Public `.codex-plugin/plugin.json` exists; exact source-install UI/CLI flow and directory listing need a client test. No invented install subcommand. |
| Cursor | CLI fallback; configure local MCP command in `.cursor/mcp.json` | Public `.cursor-plugin/marketplace.json` exists. Research candidate `/add-plugin viberaven` is withheld as a supported install until catalog resolution is verified. |
| Grok Bot | CLI fallback only if the specific product has a repository terminal | Product name is ambiguous. No dedicated adapter, MCP path or install command verified. |
| Antigravity | CLI fallback | Inspect supported repository instructions/skills; no dedicated extension install verified. |
| OpenCode | CLI fallback; local MCP command through `opencode.json` | Native schema/client smoke pending; no VibeRaven plugin claimed. |
| Pi | CLI fallback | Research candidate `pi install git:github.com/ohad6k/VibeRaven` needs Pi package metadata validation. No `@viberaven/skills` npm package assumed. |
| Devin Desktop | CLI fallback in a repository workspace | `AGENTS.md` guidance and vendor MCP settings are candidate routes; workspace/client test pending. |
| Zed | CLI fallback; local MCP command through Zed's MCP settings | No Zed extension or ACP adapter claimed. MCP is distinct from an external agent connection. |
| Gemini CLI | `gemini extensions install https://github.com/ohad6k/VibeRaven`; CLI fallback | Public `gemini-extension.json` provides `AGENTS.md` and hosted guides MCP. Source packaging confirmed; install and gallery acceptance not tested. |
| Cline | CLI fallback; local MCP command through Cline's MCP settings UI | Resolve the settings file location in the installed client. No marketplace listing verified. |
| Kiro | CLI fallback; local MCP command through `.kiro/settings/mcp.json` | Steering/power packaging unverified; no power install claimed. |
| Goose | CLI fallback; local MCP command through Goose's extension configuration | No VibeRaven extension-directory entry verified. |
| Kimi Code | CLI fallback | Research candidate `/plugins install https://github.com/ohad6k/VibeRaven` needs manifest/client validation before being advertised as supported. |
| Kilo Code | CLI fallback; local MCP command through Kilo's MCP settings | No dedicated plugin or Marketplace entry verified. |
| Jules | CLI fallback if its execution workspace supports npm commands | Connect the repository and use its instructions. No native VibeRaven package/MCP install claimed. |

This table covers the research roster; inclusion does not mean equal support. Source: the client roster reviewed for this release. Inclusion does not imply native integration.

Current public packaging checks: [Claude marketplace source](https://raw.githubusercontent.com/ohad6k/VibeRaven/main/.claude-plugin/marketplace.json), [Cursor marketplace source](https://raw.githubusercontent.com/ohad6k/VibeRaven/main/.cursor-plugin/marketplace.json), [Codex manifest](https://raw.githubusercontent.com/ohad6k/VibeRaven/main/.codex-plugin/plugin.json), [Gemini manifest](https://raw.githubusercontent.com/ohad6k/VibeRaven/main/gemini-extension.json). They prove files and names, not successful client installs.

## Local MCP configuration

The local MCP server needs a workspace. A successful `tools/list` only confirms discovery. Share one approved example folder as an MCP root or have the owner set `VIBERAVEN_MCP_ALLOWED_ROOTS` to its absolute path for this server process. Then call `viberaven_race` with `{"example":true}` in that folder. This writes local example files and checks the bundled SQL. See [local setup and replay](docs/mcp.md#local-mcp-server). A hosted connection cannot run the code on your machine.

Use the client's own schema. The common server entry is:

```json
{
  "command": "npx",
  "args": ["-y", "@viberaven/mcp@2.0.2"]
}
```

Claude Desktop and clients using an `mcpServers` object wrap it as:

```json
{
  "mcpServers": {
    "viberaven": {
      "command": "npx",
      "args": ["-y", "@viberaven/mcp@2.0.2"]
    }
  }
}
```

VS Code uses its `servers` schema instead. Do not paste a universal wrapper into every client. Confirm working directory, available tools and file permissions in a disposable repository before calling the setup tested.

Hosted guides at `https://viberaven.dev/mcp` and local repository tools have different scopes. The local CLI candidate provides preview `race` tests through the sessions engine. Connecting MCP alone does not run that CLI command, and no hosted rule-writing workflow is claimed. Account-bound operations require their own tested flow and consent. Agent guidance must not authorize automatic publishing or payments.

## Install support gate

For each native route promoted from candidate to supported, record client version, OS, exact command/config, source commit, package version, install/update/removal outcome, discovered tools and a successful check in a disposable fixture. Link actual marketplace listings only after verification. Keep the terminal fallback available where applicable.
