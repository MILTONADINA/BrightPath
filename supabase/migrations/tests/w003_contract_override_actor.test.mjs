import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const migration = readFileSync(
  new URL('../20260817010000_nullable_contract_override_staff_actor.sql', import.meta.url),
  'utf8',
);
const baseline = readFileSync(
  new URL('../20260117000000_baseline.sql', import.meta.url),
  'utf8',
);

test('platform overrides allow no staff subject while retaining the staff FK', () => {
  assert.match(migration, /ALTER COLUMN staff_id DROP NOT NULL/i);
  assert.match(
    baseline,
    /contract_overrides_staff_id_fkey[\s\S]*REFERENCES "public"\."staff"\("id"\)/i,
  );
  assert.doesNotMatch(migration, /DROP CONSTRAINT[\s\S]*staff_id/i);
});
