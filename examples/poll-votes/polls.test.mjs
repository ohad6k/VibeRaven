import test from 'node:test';
import { observePolls, verifyPolls } from './polls.mjs';

test('a signed-out vote changes the open poll and leaves the closed poll alone', async () => {
  const observed = await observePolls(process.env);
  for (const [i, row] of observed.before.entries()) {
    console.log(`${row.id}: HTTP ${observed.codes[i]}, votes ${row.votes} -> ${observed.after[i].votes}`);
  }
  verifyPolls(observed);
});
