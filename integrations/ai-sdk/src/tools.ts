import { createMCPClient, type CallToolResult, type ListToolsResult } from '@ai-sdk/mcp';
import { jsonSchema, type JSONValue } from 'ai';
import { catalog } from './catalog.js';

export type ViberavenToolName = keyof typeof catalog;
export type ViberavenProvider = 'anthropic' | 'clerk' | 'lovable' | 'nextjs' | 'openai' | 'railway' | 'stripe' | 'supabase' | 'vercel';

type MigrationFile = { path: string; content: string };
type Isolation = 'read committed' | 'repeatable read' | 'serializable';
type RaceRole = 'anon' | 'authenticated' | 'service_role' | 'postgres';
type PortableRequest = { id?: string; role?: RaceRole; claims?: Record<string, JSONValue>; statements: string[] };
type RaceSpec =
  | { format: 'migration-fix-v1'; family: 'counter' | 'credits' | 'booking' | 'invite' | 'unique_owner'; table: string; operation?: string; source_sha256: string }
  | { format: 1; rule: string; setup: string; requests: [PortableRequest, PortableRequest]; invariant: string; evidence: string; isolation?: Isolation[]; uncertain?: boolean; notes?: string }
  | { rule: string; setup: string; actors: Array<{ id: string; role: RaceRole; userId?: string; claims?: Record<string, JSONValue>; steps: Array<string | { rpc: { function: string; args?: JSONValue[] } }> }>; assertion: string; evidence?: string; isolation?: Isolation[] };

export interface ViberavenToolInputs {
  check_supabase_migrations: { sql?: string; files?: MigrationFile[]; repo?: string; url?: string; github_url?: string };
  explain_finding: { gap_id: string };
  provider_playbook: { provider?: string; topic?: string };
  race_two_users: { sql?: string; github?: { url: string; commit: string }; spec?: RaceSpec; maxOrders?: number; replayToken?: string };
  recent_provider_changes: { provider?: ViberavenProvider; query?: string; limit?: number };
  search_guides: { query: string };
}

export interface ViberavenConnectionOptions {
  /** The hosted default is https://viberaven.dev/mcp. Configure only in trusted application code. */
  endpoint?: string;
  /** Overall MCP connect and invocation timeout. The two-request check defaults to 65 seconds. */
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
  /** Attribute a public or synthetic smoke/evaluation to the operator, not organic usage. */
  ownTest?: boolean;
}

export type ViberavenToolsOptions<Names extends readonly ViberavenToolName[] = readonly ViberavenToolName[]> =
  ViberavenConnectionOptions & { tools?: Names };
type ExecutionOptions = { abortSignal?: AbortSignal; messages?: unknown[]; toolCallId?: string; context?: unknown };
type ModelOutput = { type: 'json' | 'error-json'; value: JSONValue };
export type ViberavenTool<Name extends ViberavenToolName> = {
  description: string;
  inputSchema: ReturnType<typeof jsonSchema<ViberavenToolInputs[Name]>>;
  execute: (args: ViberavenToolInputs[Name], options?: ExecutionOptions) => Promise<CallToolResult>;
  toModelOutput: (options: { output: CallToolResult }) => ModelOutput;
};
export type ViberavenTools = { [Name in ViberavenToolName]: ViberavenTool<Name> };

const names = Object.keys(catalog) as ViberavenToolName[];

function modelOutput({ output }: { output: CallToolResult }): ModelOutput {
  const value: Record<string, JSONValue> = {};
  for (const field of ['content', 'structuredContent', 'isError'] as const) {
    if (output[field] !== undefined) value[field] = output[field] as JSONValue;
  }
  return { type: output.isError === true ? 'error-json' : 'json', value };
}

export function validateOptions(options: ViberavenConnectionOptions): void {
  if (options.timeoutMs !== undefined && (!Number.isInteger(options.timeoutMs) || options.timeoutMs < 1 || options.timeoutMs > 2_147_483_647)) {
    throw new TypeError('timeoutMs must be an integer between 1 and 2147483647');
  }
  if (options.endpoint !== undefined) {
    const url = new URL(options.endpoint);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
      throw new TypeError('endpoint must be an HTTP(S) URL without embedded credentials');
    }
  }
}

export async function withViberavenClient<T>(
  options: ViberavenConnectionOptions,
  timeoutMs: number,
  abortSignal: AbortSignal | undefined,
  run: (client: Awaited<ReturnType<typeof createMCPClient>>, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const timeout = AbortSignal.timeout(options.timeoutMs ?? timeoutMs);
  const signal = abortSignal ? AbortSignal.any([abortSignal, timeout]) : timeout;
  signal.throwIfAborted();
  const client = await createMCPClient({
    clientName: options.ownTest ? 'viberaven-selftest' : 'viberaven-ai-sdk',
    initializationOptions: { signal },
    transport: {
      type: 'http',
      url: options.endpoint ?? 'https://viberaven.dev/mcp',
      fetch: options.fetch,
      ...(options.ownTest ? { headers: { 'X-VibeRaven-Test': '1' } } : {}),
    },
  });
  try {
    return await run(client, signal);
  } finally {
    await client.close();
  }
}

export function createViberavenTools(): ViberavenTools;
export function createViberavenTools<const Names extends readonly ViberavenToolName[]>(
  options: ViberavenConnectionOptions & { tools: Names },
): Pick<ViberavenTools, Names[number]>;
export function createViberavenTools(options: ViberavenConnectionOptions & { tools?: undefined }): ViberavenTools;
export function createViberavenTools(options: ViberavenToolsOptions): Partial<ViberavenTools>;
export function createViberavenTools(options: ViberavenToolsOptions = {}): Partial<ViberavenTools> {
  validateOptions(options);
  return Object.fromEntries((options.tools ?? names).map(name => {
    if (!Object.hasOwn(catalog, name)) throw new TypeError('Unknown VibeRaven tool name');
    const definition = catalog[name];
    const inputSchema = jsonSchema<ViberavenToolInputs[typeof name]>(definition.inputSchema as Parameters<typeof jsonSchema>[0]);
    const execute = (args: ViberavenToolInputs[typeof name], { abortSignal }: ExecutionOptions = {}) =>
      withViberavenClient(options, name === 'race_two_users' ? 65_000 : 20_000, abortSignal, async (client, signal) => {
        const remote = client.toolsFromDefinitions({ tools: [definition] } as ListToolsResult);
        return await remote[name].execute(args, { abortSignal: signal, toolCallId: name, messages: [] });
      });
    return [name, { description: definition.description, inputSchema, execute, toModelOutput: modelOutput }];
  }));
}
