'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');

async function retrieve(client, vector) {
  // Both workspaces use the same query. PostgreSQL applies the policy.
  const result = await client.query(
    'SELECT id FROM public.documents ORDER BY embedding <=> $1::vector LIMIT 1',
    [vector]
  );
  return result.rows[0]?.id ?? null;
}

async function begin(client, workspace) {
  await client.query('BEGIN READ ONLY');
  await client.query('SET LOCAL ROLE search_reader');
  await client.query("SELECT set_config('app.workspace', $1, true)", [workspace]);
  const { rows } = await client.query(
    'SELECT pg_backend_pid() AS pid, current_user AS reader, rolsuper, rolbypassrls ' +
    'FROM pg_roles WHERE rolname = current_user'
  );
  assert.equal(rows[0].reader, 'search_reader');
  assert.equal(rows[0].rolsuper, false);
  assert.equal(rows[0].rolbypassrls, false);
  return rows[0].pid;
}

async function checkPair(clients, workspaces, vector, expected) {
  // Both transactions stay open while the two searches run.
  const pids = await Promise.all(clients.map((c, i) => begin(c, workspaces[i])));
  assert.notEqual(pids[0], pids[1], 'Expected two PostgreSQL backends');
  const found = await Promise.all(clients.map(c => retrieve(c, vector)));
  await Promise.all(clients.map(c => c.query('ROLLBACK')));
  console.log(workspaces.join(' / '), JSON.stringify(found));
  assert.deepEqual(found, expected, 'Unexpected documents for ' + workspaces.join(' / '));
}

test('each workspace gets its own closest document on both connections', { timeout: 20000 }, async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || url !== process.env.DATABASE_URL ||
      !/^postgresql:\/\/postgres@127\.0\.0\.1:\d+\/postgres\?sslmode=disable$/.test(url)) {
    throw Error('Use npm test in the example directory');
  }
  const clients = [0, 1].map(() => new Client({
    connectionString: url, connectionTimeoutMillis: 4000, query_timeout: 6000
  }));
  try {
    await Promise.all(clients.map(c => c.connect()));
    const [admin] = clients;
    const { rows } = await admin.query(
      "SELECT current_setting('server_version') AS postgres, extversion AS pgvector " +
      "FROM pg_extension WHERE extname = 'vector'"
    );
    assert.equal(rows.length, 1, 'Requires the pgvector extension');
    console.log('PostgreSQL', rows[0].postgres, 'pgvector', rows[0].pgvector);
    const { rows: probe } = await admin.query(
      "SELECT '[1,0,0]'::vector(3) <=> '[0,1,0]'::vector(3) AS distance"
    );
    assert.equal(probe[0].distance, 1);
    await assert.rejects(admin.query("SELECT '[1,0]'::vector(3)"), { code: '22000' });
    const seed = await admin.query('SELECT id FROM public.documents ORDER BY id');
    assert.deepEqual(seed.rows.map(r => r.id), [101, 102, 201, 202], 'Expected four seeded documents');

    await checkPair(clients, ['blue', 'orange'], '[1,0,0]', [101, 201]);
    await checkPair(clients, ['orange', 'blue'], '[0,1,0]', [202, 102]);
  } finally {
    await Promise.allSettled(clients.map(c => c.end()));
  }
});
