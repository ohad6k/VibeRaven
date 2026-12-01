# @viberaven/ai-sdk

Give Vercel AI SDK agents VibeRaven’s hosted MCP tools for Supabase migration
review, two-request checks in disposable PostgreSQL, source-linked provider
guides, dated provider changes and VibeRaven finding explanations.

## Quickstart

Run `npm install ai @viberaven/ai-sdk`. Configure your AI SDK model credentials
for the model in the example. The hosted VibeRaven calls need no VibeRaven API
key. On Node 20.3+ below Node 22, install with
`npm install ai@6 @viberaven/ai-sdk`. AI SDK 7 requires Node 22 or newer.

```ts
import { ToolLoopAgent } from 'ai';
import { createViberavenTools } from '@viberaven/ai-sdk';

const agent = new ToolLoopAgent({
  model: 'openai/gpt-5-mini',
  tools: createViberavenTools({ tools: ['search_guides'] }),
  stopWhen: ({ steps }) => steps.length >= 3,
});
const result = await agent.generate({ prompt: 'Why can Supabase SELECT return 42501 even with RLS?' });
console.log(result.text);
```

## API

`createViberavenTools(options?)` returns a typed AI SDK tool set immediately.
Use `tools: ['search_guides']` to expose a subset to your agent. The defaults
are `check_supabase_migrations`, `race_two_users`, `provider_playbook`,
`search_guides`, `recent_provider_changes`, and `explain_finding`.
The package opens an HTTP MCP connection on each tool invocation and closes it
after the call. `timeoutMs` sets an invocation time limit. It defaults to 20
seconds, or 65 seconds for the two-request check. The tools preserve MCP
`content`, `structuredContent` and `isError` for the model. Transport
failures reject the tool call.

```ts
import { checkProviderAssumption } from '@viberaven/ai-sdk';

const evidence = await checkProviderAssumption({
  provider: 'supabase',
  operation: 'select',
  errorCode: '42501',
  assumption: 'An RLS SELECT policy grants table privileges by itself',
});
console.log(evidence.status, evidence.sources, evidence.verifiedLive);
```

Status describes retrieval. `retrieved` means the server returned a source,
`partial` means one requested retrieval failed, `no_evidence` means the
successful requests supplied no source, and `unavailable` means no requested
retrieval succeeded. Unsupported change packs use guide search alone. Sources
retain the server’s URLs and supplied date semantics. An undated source has
`date: null`. The helper checks published guidance, so `verifiedLive` is
always `false`. Review the raw `guides` and `changes` before drawing a
conclusion about the assumption.

Tool inputs go to `https://viberaven.dev/mcp`. Supply redacted errors and
only authorized public or synthetic SQL. The local `npx -y viberaven@1.20.1 check`
keeps migration files on the workstation. A two-request check exercises its
specified invariant in a disposable database. Live project behavior requires
its own evidence. [Privacy policy](https://viberaven.dev/privacy)

## Development

Run `npm ci` followed by `npm test` from this directory. Tests replay recorded
hosted MCP responses using a test fetch implementation.
