import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// INV-AUTHZ-027: formatting must not erase the legacy whitespace counterexample.
test('INV-AUTHZ-027 retains the visibly quoted whitespace-bearing stored channel', () => {
  const spec = readFileSync(
    new URL('../docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', import.meta.url),
    'utf8'
  );
  assert.ok(
    spec.includes('**Falsified by:** projecting a stored `" sms "` row as `sms`'),
    'INV-AUTHZ-027 must distinguish the stored " sms " channel from canonical sms'
  );
});
