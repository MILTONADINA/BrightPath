// Cap on the known-divergence lists (ADR-008, INV-DATA-001): the lists may only shrink.
// Raising a cap is a reviewed diff to this file, never a side effect of adding a line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const entries = (f) =>
  readFileSync(join(here, f), 'utf8')
    .split('\n')
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter(Boolean);

const CAP_DIVERGENCE = 83;
const CAP_REVERSE_TABLES = 184;

test('known-divergence list does not exceed its cap', () => {
  const e = entries('migration-replay-known-divergence.txt');
  assert.ok(e.length <= CAP_DIVERGENCE, `${e.length} entries > cap ${CAP_DIVERGENCE}: the list MUST NOT gain entries`);
  assert.equal(new Set(e).size, e.length, 'duplicate entries');
});

test('known reverse-tables list does not exceed its cap', () => {
  const e = entries('migration-replay-known-reverse-tables.txt');
  assert.ok(e.length <= CAP_REVERSE_TABLES, `${e.length} entries > cap ${CAP_REVERSE_TABLES}: the list MUST NOT gain entries`);
  assert.equal(new Set(e).size, e.length, 'duplicate entries');
});

// Content pin: the count caps alone allow a swap (drop a fixed entry, add a new divergence).
// Every live entry must appear in the committed baseline snapshot, so a list may only shrink.
// The baseline file is never edited to admit a new entry; shrinking the lists needs no baseline change.
const baseline = JSON.parse(readFileSync(join(here, 'migration-replay-known-lists.baseline.json'), 'utf8'));

test('known-divergence entries are a subset of the committed baseline (no swaps)', () => {
  const allowed = new Set(baseline.divergence);
  const added = entries('migration-replay-known-divergence.txt').filter((l) => !allowed.has(l));
  assert.deepEqual(added, [], 'entries not in the baseline: the list MUST NOT gain entries');
});

test('known reverse-tables entries are a subset of the committed baseline (no swaps)', () => {
  const allowed = new Set(baseline.reverseTables);
  const added = entries('migration-replay-known-reverse-tables.txt').filter((l) => !allowed.has(l));
  assert.deepEqual(added, [], 'entries not in the baseline: the list MUST NOT gain entries');
});
