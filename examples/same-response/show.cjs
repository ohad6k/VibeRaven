'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const names = ['base', 'wrong-units', 'thirty-day-bug', 'repaired'];
function summarize(result, status) {
  assert.equal(result.format, 'viberaven-variants/1');
  assert.ok(['MATCH', 'DIFFERENCE'].includes(result.decision), 'Check was incomplete or blocked.');
  assert.equal(status, result.exitCode);
  assert.equal(status, result.decision === 'DIFFERENCE' ? 1 : 0);
  assert.deepEqual(result.controls.mismatches, [], 'Control runs disagreed.');
  assert.deepEqual([...result.controls.names].sort(), [...names].sort());
  const members = result.groups.flatMap(g => g.variants.map(v => v.name));
  assert.deepEqual(members.sort(), [...names].sort());
  const group = name => result.groups.find(g => g.variants.some(v => v.name === name));
  const initial = group('base').observations;
  assert.ok(initial.length);
  assert.ok(initial.every(x => /^[0-9a-f]{64}$/.test(x.response.digest) && /^[0-9a-f]{64}$/.test(x.data)));
  const lines = ['VibeRaven   Local version comparison', ''];
  let changed = 0;
  for (const [index, before] of initial.entries()) {
    const req = before.response;
    lines.push(`After ${req.method} ${req.path}`);
    lines.push('Version            HTTP   Reply   Writes   Stored state');
    for (const name of names) {
      const next = group(name).observations[index];
      const res = next.response;
      assert.equal(res.path, req.path);
      assert.equal(res.method, req.method);
      assert.equal(res.comparison, 'bytes');
      assert.equal(res.ok, true);
      assert.ok(Number.isInteger(next.rowWrites) && next.rowWrites >= 0);
      assert.match(next.data, /^[0-9a-f]{64}$/);
      assert.match(res.digest, /^[0-9a-f]{64}$/);
      const response = res.digest === req.digest && res.status === req.status ? 'same' : 'diff';
      const data = next.data === before.data ? 'same' : 'different';
      if (name !== 'base' && response === 'same' && data === 'different') changed++;
      const base = name === 'base';
      lines.push([name.padEnd(18), String(res.status).padEnd(6), (base ? 'base' : response).padEnd(7),
        String(next.rowWrites).padEnd(8), base ? 'base' : data].join(' '));
    }
    lines.push('');
  }
  lines.push(`${changed} ${changed === 1 ? 'comparison had' : 'comparisons had'} the same response with different stored data.`);
  lines.push('Control runs agreed. The check covers only the requests above.');
  return lines.join('\n');
}

module.exports = summarize;
if (require.main === module) {
  try {
    const cli = require.resolve('@viberaven/cli/dist/cli.js');
    assert.equal(require('@viberaven/cli/package.json').version, require('./package.json').devDependencies['@viberaven/cli']);
    const args = [cli, 'run', '--app', '--variants', 'variants.json', '--benchmark', '--json'];
    const run = spawnSync(process.execPath, args, { encoding: 'utf8', cwd: __dirname, stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 4194304, timeout: 180000, windowsHide: true });
    if (run.error) throw run.error;
    const result = JSON.parse(run.stdout);
    console.log(summarize(result, run.status));
    // The demo completes when it has shown the comparison. For CI, preserve the
    // underlying verdict with npm run compare rather than this display command.
  } catch (e) {
    console.error('No reliable comparison to display. Check the prerequisites and run npm run compare for the raw verdict.');
    process.exitCode = 2;
  }
}
