import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const runbook = readFileSync(
  new URL('../docs/OWNER_PENDING_MIGRATIONS.md', import.meta.url),
  'utf8',
);

test('pending-migration runbook derives mutable queue facts from the applied head', () => {
  assert.match(runbook, /pending count[^\n]*not hard-coded/i);
  assert.match(runbook, /readdirSync\(['"]supabase\/migrations['"]\)/);
  assert.match(runbook, /q\.length/);
  assert.match(runbook, /q\[0\]/);
  assert.match(runbook, /q\.at\(-1\)/);
  assert.doesNotMatch(runbook, /\b(?:exactly|total of)\s+\d+\s+(?:pending\s+)?migrations?\b/i);
});

test('owner action binds the whole measured queue rather than a named tail', () => {
  const ownerAction = runbook.slice(runbook.indexOf('**Owner action:**'));
  assert.match(ownerAction, /capture the complete pending filename list/i);
  assert.match(ownerAction, /that exact queue applies in timestamp order/i);
  assert.match(ownerAction, /captured terminal filename/i);
});
