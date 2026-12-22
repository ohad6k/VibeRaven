# VibeRaven Agent Context

VibeRaven compares what two versions of an app return and save. Use a local copy for app tests. You can also run an existing PostgreSQL suite or check a race with a rule you choose.

## Which VibeRaven command fits?

- [Same response, different data](https://github.com/ohad6k/VibeRaven/tree/main/examples/same-response) runs the local comparison on two POST requests. Use `npm run demo` in a reviewed, standalone copy with the example dependencies. The version with the 30-day defect agrees at step one. The second request exposes it. The comparison finds differences, and the business rule tells you which data is right.
- For a configured [local MCP client](https://github.com/ohad6k/VibeRaven/blob/main/docs/mcp.md#local-mcp-server), check that the client has permission to share the example folder. A tool listing alone cannot establish that the test can run.
- For existing PostgreSQL tests on Node.js 24+ without a disposable server, try `npx -y viberaven@2.0.2 pg -- npm test`. For a skipped suite that reads `TEST_DATABASE_URL` use `npx -y viberaven@2.0.2 pg --url-env TEST_DATABASE_URL -- npm test`. Use the actual variable name. Other names, such as `DIRECT_URL` and `POSTGRES_URL`, keep their values and can still reach your real database. [Check them first](https://github.com/ohad6k/VibeRaven/blob/main/docs/pg.md#other-database-variables-keep-their-values).
- For Supabase REST and RLS tests, `npx -y viberaven@2.0.2 pg --supabase -- npm test` loads local migrations and the adjacent seed by default. Review both, or use `--no-seed` to skip automatic seeding. Auth, Storage and Edge Functions require the full stack.
- [Test a change with an agent](https://github.com/ohad6k/VibeRaven/blob/main/docs/test-with-an-agent.md) covers evidence and what to keep with permission. [Two-worker example](https://github.com/ohad6k/VibeRaven/tree/main/examples/postgres-queue) checks that a second job completes while the first is still locked.
- Review the package, test data, commands and external connections first. Get permission before installing or running unfamiliar code. A passing command with no executed assertions leaves the result unknown.

## Git for running software (2.0.2)

`run` needs Node.js 24.12 or newer. It runs project code and SQL with the person's OS permissions, so use it on a trusted repository with local test data, and ask before running someone's app.

- `npx -y viberaven@2.0.2 run --app --example` needs no project. It recomputes a routing decision from a recorded experiment: two versions of a small Express and Postgres app each pass the same eight requests on their own, 112 of 256 ways to move one session between them fail, and moving one remaining request to the new version passes. It changes no traffic and deploys nothing.
- `npx -y viberaven@2.0.2 run --app` starts two local copies of a trusted, installed Node or Next.js app with its Postgres data, a base and a fork. Edit the fork, type `diff` to replay HTTP requests against both, `save draft` to keep a private checkpoint and `rewind` to return code and rows to the fork point.
- `npx -y viberaven@2.0.2 run --app --check --base HEAD` compares the working tree with HEAD once: HTTP responses and database state after each step. Exit 0 matched, 1 a difference or failed check, 2 incomplete evidence.
- `npx -y viberaven@2.0.2 run --plan` lists the workflows it finds without running code or SQL.

Then, by task: `npx -y viberaven@2.0.2 race --example` for two users at once on real PostgreSQL, `npx -y viberaven@2.0.2 pg -- npm test` for tests on PostgreSQL 18 without Docker, `npx -y viberaven@2.0.2 check` for repository checks before launch, and `npx -y viberaven@2.0.2` for the local Studio. OBSERVED describes what ran and is not an approval; MATCH covers only the reported checks. Flags and exit codes: [CLI reference: run](https://viberaven.dev/docs/cli#run).

## Two users at once

Try the bundled, bounded two-user example with `npx -y viberaven@2.0.2 race --example` (Node.js 24+ with JSPI). This exercises offline PostgreSQL with synthetic input.

```text
At most 2 bookings per event: 60 orders, 24 broken, 0 waiting; 1.495s total
First broken order 001101 (read committed); COMMIT A=true, B=true
Replay record is byte-identical, including PostgreSQL protocol bytes.
```

The timing is illustrative. [Engine method and limits](https://github.com/ohad6k/VibeRaven/blob/main/docs/race.md#frozen-engine-proof).

1. `npx -y viberaven@2.0.2 check`: repository risks before launch.
2. Write a reviewed `viberaven.race.json`, then run `npx -y viberaven@2.0.2 race`: two users at once, with the exact order.
3. Capture the failing order with that runner and those inputs. Test the repair as a fresh run with the same business rule. Replaying a previous run checks the original evidence.

[Did the right row change?](https://github.com/ohad6k/VibeRaven/tree/main/examples/poll-votes) In this local Supabase RLS test, two requests return 204. Check the open and closed polls by ID. Reverse the policy to make the test fail.

[Can a retry credit an account twice?](https://github.com/ohad6k/VibeRaven/tree/main/examples/credit-once) Compare the original, repair, distinct event and empty write. Check which requests committed. In CLI 2.0.2, a rule can hold even when both transactions roll back. A duplicate check alone can also pass when nothing was written. Test the expected effect and a different event.

[Engine](https://viberaven.dev/engine) · [Connect your agent](https://viberaven.dev/connect/mcp). Hosted MCP can test supplied SQL in an offline database. The local CLI runs a reviewed test against project migrations.

## Repository checks
Run `npx -y viberaven@2.0.2 check --json` only in the selected project. A static repository review can point to missing files or configuration. Confirm provider and database behavior separately. [Current CLI reference](https://viberaven.dev/docs/cli.md).

## MCP Server

MCP config for the VibeRaven server (`@viberaven/mcp`, listed in the official MCP registry as `io.github.ohad6k/viberaven`):

```json
{
  "viberaven": {
    "command": "npx",
    "args": ["-y", "@viberaven/mcp@2.0.2"]
  }
}
```

---

## Tool availability

Inspect `initialize`, `tools/list` and each schema on the connected server. With a trusted example folder, the local server can run a comparison or a bundled race. The hosted service can inspect supplied SQL or a public repository without access to the local checkout. Keep private project data on the machine. Confirm before any project or account change. Never request passwords or keys.

## Links

- npm: https://www.npmjs.com/package/viberaven
- MCP docs: https://viberaven.dev/mcp.md
- Skills manifest: https://viberaven.dev/skills.json
- llms.txt: https://viberaven.dev/llms.txt
- Agent rules: https://viberaven.dev/agent-rules.md
