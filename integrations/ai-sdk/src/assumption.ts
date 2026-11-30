import type { CallToolResult } from '@ai-sdk/mcp';
import { createViberavenTools, type ViberavenConnectionOptions, type ViberavenProvider } from './tools.js';

export interface ProviderAssumptionInput {
  provider: string;
  operation: string;
  errorCode?: string;
  assumption: string;
}
export interface ProviderSource {
  url: string;
  title?: string;
  date: string | null;
  dateKind?: string;
  dateNote?: string;
}
export interface ProviderAssumptionResult {
  status: 'retrieved' | 'partial' | 'no_evidence' | 'unavailable';
  sources: ProviderSource[];
  verifiedLive: false;
  guides: CallToolResult | null;
  changes: CallToolResult | null;
}

const changeProviders = new Set<string>(['anthropic', 'clerk', 'lovable', 'nextjs', 'openai', 'railway', 'stripe', 'supabase', 'vercel']);
type Entry = Record<string, unknown>;

function records(value: unknown): Entry[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is Entry => Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry))
    : [];
}

function string(value: unknown): string | undefined {
  return typeof value === 'string' && value.length ? value : undefined;
}

function date(value: unknown): string | null {
  const raw = string(value);
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw ? null : raw;
}

function successful(result: CallToolResult | null): result is CallToolResult {
  const data = result?.structuredContent as Entry | undefined;
  return Boolean(result && !result.isError && data && !data.input_required);
}

function collectSources(guides: CallToolResult | null, changes: CallToolResult | null): ProviderSource[] {
  const sources = new Map<string, ProviderSource>();
  const add = (raw: unknown, details: Entry) => {
    if (typeof raw !== 'string' || !/^https?:\/\//i.test(raw)) return;
    let url: URL;
    try { url = new URL(raw); } catch { return; }
    if (!url?.hostname || url.username || url.password) return;
    const title = string(details.title);
    const day = date(details.date);
    const dateKind = string(details.dateKind);
    const dateNote = string(details.dateNote);
    const key = JSON.stringify([raw, day, dateKind]);
    if (!sources.has(key)) sources.set(key, {
      url: raw, date: day,
      ...(title ? { title } : {}),
      ...(day && dateKind ? { dateKind } : {}),
      ...(day && dateNote ? { dateNote } : {}),
    });
  };

  if (successful(guides)) {
    for (const entry of records((guides.structuredContent as Entry).results)) add(entry.url, entry);
  }
  if (successful(changes)) {
    for (const entry of records((changes.structuredContent as Entry).entries)) {
      add(entry.officialSource, entry);
      for (const source of records(entry.sources)) {
        if (source.url !== entry.officialSource || source.date) add(source.url, source);
      }
    }
  }
  return [...sources.values()];
}

/** Retrieve provider evidence. Status describes retrieval, not whether the assumption is true. */
export async function checkProviderAssumption(
  input: ProviderAssumptionInput,
  options: ViberavenConnectionOptions & { abortSignal?: AbortSignal } = {},
): Promise<ProviderAssumptionResult> {
  const provider = input.provider.trim().toLowerCase();
  const operation = input.operation.trim().toLowerCase();
  const assumption = input.assumption.trim();
  const errorCode = input.errorCode?.trim();
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(provider) || !operation || !assumption) {
    throw new TypeError('Pass a provider id, operation and a nonempty public assumption');
  }
  const question = [operation, errorCode, assumption].filter(Boolean).join(' ');
  if (question.length > 500 - provider.length - 1) throw new TypeError('Keep the public troubleshooting query within 500 characters');
  const tools = createViberavenTools({ ...options, tools: ['search_guides', 'recent_provider_changes'] });
  const execution = { abortSignal: options.abortSignal };
  const hasChangesPack = changeProviders.has(provider);
  const [guideAttempt, changeAttempt] = await Promise.allSettled([
    tools.search_guides.execute({ query: `${provider} ${question}` }, execution),
    hasChangesPack
      ? tools.recent_provider_changes.execute({ provider: provider as ViberavenProvider, query: question, limit: 2 }, execution)
      : Promise.resolve(null),
  ]);
  options.abortSignal?.throwIfAborted();
  const guides = guideAttempt.status === 'fulfilled' ? guideAttempt.value : null;
  const changes = changeAttempt.status === 'fulfilled' ? changeAttempt.value : null;
  const sources = collectSources(guides, changes);
  const failures = Number(!successful(guides)) + Number(hasChangesPack && !successful(changes));
  const status = failures === (hasChangesPack ? 2 : 1) ? 'unavailable'
    : failures > 0 ? 'partial'
    : sources.length > 0 ? 'retrieved' : 'no_evidence';
  return { status, sources, verifiedLive: false, guides, changes };
}
