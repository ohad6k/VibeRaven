import assert from 'node:assert/strict';

const ids = ['open', 'closed'];
const initial = [{ id: 'open', votes: 10 }, { id: 'closed', votes: 20 }];
const expected = [{ id: 'open', votes: 11 }, { id: 'closed', votes: 20 }];
const port = value => /^[1-9]\d{3,4}$/.test(value ?? '') && Number(value) > 1023 && Number(value) <= 65535;

// This small fixture only talks to the temporary API supplied to the test.
// Never paste a project URL, an account key or a real .env file into this example.
export async function observePolls(env, request = fetch) {
  const { SUPABASE_URL: origin, SUPABASE_ANON_KEY: key, PGHOST, PGPORT } = env;
  const match = /^http:\/\/127\.0\.0\.1:(\d+)$/.exec(origin ?? '');
  if (!match || !port(match[1]) || PGHOST !== '127.0.0.1' || !port(PGPORT) || !key) {
    throw new Error('Use npm test in the standalone example with a fresh VibeRaven database.');
  }

  const table = origin + '/rest/v1/vr_polls';
  const options = method => ({
    method, headers: { apikey: key }, redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  async function read() {
    const response = await request(table + '?select=id,votes', options('GET'));
    assert.equal(response.status, 200, 'Check the schema and SELECT grant.');
    const rows = await response.json();
    assert.ok(Array.isArray(rows) && rows.length === 2, 'Expected both polls.');
    return ids.map(id => {
      const row = rows.find(item => item?.id === id);
      assert.ok(row && Number.isSafeInteger(row.votes), 'Missing poll or invalid tally.');
      return { id, votes: row.votes };
    });
  }

  const before = await read();
  assert.deepEqual(before, initial, 'Check the seed before writing.');
  const codes = [];
  for (const { id, votes } of before) {
    const init = options('PATCH');
    init.headers['Content-Type'] = 'application/json';
    init.headers.Prefer = 'return=minimal';
    init.body = JSON.stringify({ votes: votes + 1 });
    const response = await request(table + '?id=eq.' + id, init);
    codes.push(response.status);
    await response.body?.cancel();
  }
  const after = await read();
  return { before, codes, after };
}

export function verifyPolls({ before, codes, after }) {
  assert.deepEqual(before, initial, 'Initial tallies differ.');
  assert.equal(codes.length, 2, 'One write per poll is required.');
  assert.ok(codes.every(code => code >= 200 && code < 300), 'Check UPDATE grants and the local API.');
  assert.deepEqual(after, expected, 'Only the open poll should gain a vote.');
}
