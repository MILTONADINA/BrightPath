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
