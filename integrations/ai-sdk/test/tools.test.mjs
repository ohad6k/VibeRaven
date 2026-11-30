import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkProviderAssumption, createViberavenTools } from '../dist/index.js';

const { events } = JSON.parse(readFileSync(new URL('./fixtures/hosted-mcp.json', import.meta.url), 'utf8'));
const input = { provider: 'Supabase', operation: 'SELECT', errorCode: '42501', assumption: 'RLS alone grants table permission' };
const execution = { toolCallId: 'fixture', messages: [], context: {} };

function fixtureFetch(overrides = {}) {
  const seen = [];
  const fetch = async (input, init) => {
    assert.equal(String(input), 'https://viberaven.dev/mcp');
    const message = JSON.parse(init.body);
    seen.push(message);
    if (message.id === undefined) return new Response(null, { status: 202 });
    const selected = events.find(event => event.method === message.method &&
      (event.method !== 'tools/call' || event.params.name === message.params.name));
    const result = overrides[message.params?.name] ?? selected?.result;
    return Response.json({ jsonrpc: '2.0', id: message.id, ...(result ? { result } : { error: { code: -32602, message: 'unsupported' } }) });
  };
  return { fetch, seen };
}

test('creates only the six selected tools, with no eager requests', () => {
  const stub = fixtureFetch();
  const tools = createViberavenTools({ fetch: stub.fetch });
  assert.deepEqual(Object.keys(tools).sort(), [
    'check_supabase_migrations', 'explain_finding', 'provider_playbook', 'race_two_users',
    'recent_provider_changes', 'search_guides',
  ]);
  assert.equal(stub.seen.length, 0);
  assert.deepEqual(Object.keys(createViberavenTools({ tools: ['search_guides'] })), ['search_guides']);
});

test('passes recorded structuredContent and MCP errors through to the model', async () => {
  const error = { content: [{ type:'text', text:'invalid finding' }], isError: true, structuredContent: { reason: 'unknown_id' } };
  const stub = fixtureFetch({ explain_finding: error });
  const tools = createViberavenTools({ fetch: stub.fetch });
  const result = await tools.search_guides.execute(events[2].params.arguments, execution);
  assert.deepEqual(result.structuredContent, events[2].result.structuredContent);
  assert.equal(result.isError, events[2].result.isError);
  const failed = await tools.explain_finding.execute({ gap_id:'bad' }, execution);
  assert.deepEqual(failed, error);
  assert.deepEqual(tools.explain_finding.toModelOutput({ output:failed }), { type:'error-json', value:error });
  assert.equal(stub.seen.some(message => message.method === 'tools/list'), false);
});

test('extracts real links and date semantics from recorded responses, with no live claim', async () => {
  const stub = fixtureFetch();
  const result = await checkProviderAssumption(input, { fetch: stub.fetch });
  assert.equal(result.status, 'retrieved');
  assert.equal(result.verifiedLive, false);
  assert.deepEqual(stub.seen.filter(message => message.method === 'tools/call').map(message => message.params)
    .sort((a,b) => a.name.localeCompare(b.name)), events.slice(2,4).map(event => event.params)
    .sort((a,b) => a.name.localeCompare(b.name)));
  const dateEntry = events[3].result.structuredContent.entries[0];
  assert.ok(result.sources.some(s => s.url === dateEntry.officialSource && s.date === dateEntry.date && s.dateKind === dateEntry.dateKind));
  const firstGuide = events[2].result.structuredContent.results[0];
  assert.ok(result.sources.some(s => s.url === firstGuide.url && s.date === null));
  assert.ok(!result.sources.some(s => s.url === dateEntry.sources[1].url && s.date !== null));
});

test('distinguishes no evidence, partial, failed and abort without making up sources', async () => {
  const empty = { content: [], structuredContent: { results: [], entries: [] } };
  const errors = { ...empty, isError:true };
  const check = (overrides) => checkProviderAssumption(input, { fetch: fixtureFetch(overrides).fetch });
  assert.equal((await check({ search_guides:empty, recent_provider_changes:empty })).status, 'no_evidence');
  assert.equal((await check({ search_guides:errors })).status, 'partial');
  assert.deepEqual(await check({ search_guides:errors, recent_provider_changes:errors }),
    { status:'unavailable', sources:[], verifiedLive:false, guides:errors, changes:errors });
  const controller = new AbortController();
  controller.abort();
  const stub = fixtureFetch();
  const tool = createViberavenTools({fetch:stub.fetch}).search_guides;
  await assert.rejects(tool.execute({ query:'rls' }, { ...execution, abortSignal:controller.signal }));
  assert.equal(stub.seen.length, 0);
});

test('blocks malformed assumption input before any request', async () => {
  const stub = fixtureFetch();
  await assert.rejects(checkProviderAssumption({ ...input, provider:'../private' }, { fetch:stub.fetch }), TypeError);
  assert.equal(stub.seen.length, 0);
});
