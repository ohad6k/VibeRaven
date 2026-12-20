'use strict';
// VibeRaven 2.0.2 sample-specific check. Both sample requests must commit.
// A different application may legitimately reject one request. Read only
// fixed filenames in this example. A local digest checks consistency, not origin.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const sha = b => createHash('sha256').update(b).digest('hex');

// This fixture uses two simple INSERTs after the session setup. For these
// statements a PostgreSQL CommandComplete counts inserts. Never print the
// wire data. A row count alone says nothing about the stored values.
function affected(event) {
  assert.equal(event.tag, 'INSERT');
  assert.match(event.wireHex, /^(?:[a-f0-9]{2})+$/);
  const b = Buffer.from(event.wireHex, 'hex');
  assert.equal(b[0], 0x43); // CommandComplete
  const stop = 1 + b.readUInt32BE(1);
  assert(stop > 6 && stop <= b.length && b[stop - 1] === 0);
  const tag = b.toString('utf8', 5, stop - 1);
  assert.match(tag, /^INSERT 0 [01]$/);
  return Number(tag.at(-1));
}

function inspect(variant) {
  const folder = fs.realpathSync(__dirname);
  const read = (file, max) => {
    const p = path.join(folder, file);
    assert.equal(fs.realpathSync(p), p);
    const stat = fs.lstatSync(p);
    assert(stat.isFile() && stat.size > 0 && stat.size <= max);
    return fs.readFileSync(p);
  };
  assert(['fixed', 'distinct'].includes(variant));
  const report = JSON.parse(read('.viberaven/race/report.json', 512000));
  const spec = read(variant + '.json', 10000);
  const requests = JSON.parse(spec).requests;
  assert.equal(requests.length, 2);
  const migration = read('repaired/001.sql', 10000);
  const records = read('.viberaven/race/report.records.jsonl', 8000000);
  assert.equal(report.format, 1);
  assert.equal(report.toolVersion, '2.0.2');
  assert.equal(report.backend, 'engine');
  assert.equal(report.complete, true);
  assert.equal(report.replay, null);
  assert.equal(report.initialInvariant, true);
  assert.equal(report.status, 'passed');
  assert.equal(report.exitCode, 0);
  assert.equal(report.broken, 0);
  assert.equal(report.tested, 252);
  assert.equal(report.totalInterleavings, report.tested);
  assert.equal(report.executedInterleavings, report.tested);
  assert.equal(report.specSHA256, sha(spec));
  assert.deepEqual(report.migrations, [{ file: '001.sql', sha256: sha(migration) }]);
  assert.equal(report.recordSHA256, sha(records));
  const orders = new Set();
  const lines = records.toString('utf8').trimEnd().split('\n');
  assert.equal(lines.length, report.tested);
  for (const [index, line] of lines.entries()) {
    const row = JSON.parse(line);
    assert.equal(row.k, index);
    assert.equal(row.iso, 'read committed');
    assert.equal(row.ruleHolds, true);
    assert.match(row.order, /^[01]{10}$/);
    assert.equal(row.order.split('1').length, 6);
    assert.deepEqual(row.committed, [true, true]);
    assert.deepEqual(row.errs, [[], []]);
    assert(row.trace.every(e => (e.session === 0 || e.session === 1)
      && ['issue', 'complete', 'wait', 'wake'].includes(e.event)));
    let inserted = 0;
    for (const session of [0, 1]) {
      const issued = row.trace.filter(e => e.event === 'issue' && e.session === session);
      assert.deepEqual(issued.map(e => e.step), [0, 1, 2, 3, 4]);
      assert.deepEqual(issued.slice(2, 4).map(e => e.sql), requests[session].statements);
      assert.equal(issued[4].sql, 'COMMIT');
      const events = row.trace.filter(x => x.event === 'complete' && x.session === session);
      assert.deepEqual(events.map(x => x.step), [0, 1, 2, 3, 4]);
      assert.equal(affected(events[2]), 1);
      inserted += affected(events[3]);
      assert.equal(events[4].tag, 'COMMIT');
    }
    assert.equal(inserted, variant === 'fixed' ? 1 : 2);
    orders.add(row.order);
  }
  assert.equal(orders.size, report.tested);
  return report.tested;
}

if (require.main === module) {
  try {
    const count = inspect(process.argv[2]);
    console.log(`VibeRaven sample: both requests committed and the rule held in ${count} bounded orders. Expected inserted rows per order: ${process.argv[2] === 'fixed' ? 1 : 2}.`);
  } catch {
    console.error('Sample evidence incomplete. Rerun the matching test, then check the inputs and transaction outcomes locally.');
    process.exitCode = 2;
  }
}
module.exports = inspect;
