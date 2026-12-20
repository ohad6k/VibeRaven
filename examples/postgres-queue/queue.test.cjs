'use strict';
// One disposable, local database. Two workers in the same database.
// Import exercise(pool) from your tests, or use the standalone test below.
const { randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');

async function exercise(pool, { waitMs = 1100, serial = false, skipLocked = true } = {}) {
  const start = performance.now();
  const elapsed = () => Math.round((performance.now() - start) * 10) / 10;
  const table = 'worker_check_' + randomBytes(10).toString('hex');
  // The table name is random, not caller input. Values are parameters.
  const claim = `WITH next_job AS (
    SELECT id FROM ` + table + ` WHERE owner IS NULL
    ORDER BY id LIMIT 1 FOR UPDATE` + (skipLocked ? ' SKIP LOCKED' : '') + `
  ) UPDATE ` + table + ` AS j SET owner = $1
    FROM next_job WHERE j.id = next_job.id RETURNING j.id`;
  const events = [];
  const mark = stage => events.push([stage, elapsed()]);
  let first, second, created = false, open = false, pending, phase, timer;
  const work = async () => {
    phase = 'checkout';
    mark(phase);
    second = await pool.connect();
    phase = 'begin';
    mark(phase);
    await second.query('BEGIN');
    phase = 'claim';
    mark(phase);
    const q = await second.query(claim, ['B']);
    phase = 'commit';
    mark(phase);
    await second.query('COMMIT');
    phase = 'done';
    mark(phase);
    const id = q.rows[0]?.id ?? null;
    second.release();
    second = null;
    return id;
  };
  async function releaseFirst() {
    mark('release-first');
    await first.query('COMMIT');
    open = false;
    first.release();
    first = null;
  }
  try {
    await pool.query('CREATE TABLE ' + table + ' (id int PRIMARY KEY, owner text)');
    created = true;
    await pool.query('INSERT INTO ' + table + ' VALUES (1, NULL), (2, NULL)');
    first = await pool.connect();
    await first.query('BEGIN');
    open = true;
    const a = (await first.query(claim, ['A'])).rows[0]?.id ?? null;
    mark('claimed-first');
    if (serial) await releaseFirst();
    pending = work();
    if (open) {
      await Promise.race([pending, new Promise(resolve => { timer = setTimeout(resolve, waitMs); })]);
      clearTimeout(timer);
    } else {
      await pending;
    }
    const atRelease = serial ? 'serial' : phase;
    if (open) await releaseFirst();
    const b = await pending;
    const rows = (await pool.query('SELECT id, owner FROM ' + table + ' ORDER BY id')).rows;
    const correct = a === 1 && b === 2 && rows.length === 2 &&
      rows[0].id === 1 && rows[0].owner === 'A' && rows[1].id === 2 && rows[1].owner === 'B';
    return { a, b, rows, correct, atRelease, overlap: atRelease === 'done', events, ms: elapsed() };
  } finally {
    clearTimeout(timer);
    // Dispose open connections on errors, then remove only this run's table.
    if (first) first.release(open);
    if (pending) await pending.catch(() => {});
    if (second) second.release(true);
    if (created) await pool.query('DROP TABLE ' + table);
  }
}
module.exports = { exercise };

if (require.main === module) {
  const test = require('node:test');
  test('a second worker commits a different job while the first still holds its row', async () => {
    const value = process.env.QUEUE_TEST_DATABASE_URL;
    assert.ok(value, 'Provide QUEUE_TEST_DATABASE_URL for a disposable loopback database');
    const uri = new URL(value);
    assert.ok(['postgres:', 'postgresql:'].includes(uri.protocol) && uri.hostname === '127.0.0.1'
      && uri.port && !uri.searchParams.has('host'), 'Only a local test database is supported');
    const { Pool } = require('pg');
    const pool = new Pool({
      host: '127.0.0.1', port: Number(uri.port), database: decodeURIComponent(uri.pathname.slice(1)),
      user: decodeURIComponent(uri.username), password: decodeURIComponent(uri.password),
      max: 2, connectionTimeoutMillis: 5000, query_timeout: 6000, ssl: false
    });
    try {
      const row = await exercise(pool);
      assert.ok(row.correct, 'Incorrect job ownership');
      assert.ok(row.overlap, 'Overlap unverified. Second worker was in ' + row.atRelease + ' when the first was released.');
    } finally {
      await pool.end();
    }
  });
}
