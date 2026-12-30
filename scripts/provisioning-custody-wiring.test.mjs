import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const runner = readFileSync(new URL('./run-migration-regression-gate.sh', import.meta.url), 'utf8');

test('INV-TENANCY-001 custody regression is explicitly required by the migration gate', () => {
  const required = runner.match(/readonly REQUIRED_MIGRATION_FILES=\(([\s\S]*?)\n\)/);
  assert.ok(required, 'the required migration file catalogue is missing');
  assert.ok(
    required[1]
      .split(/\s+/)
      .includes('supabase/migrations/tests/provisioning_identity_custody_fence.test.mjs'),
    'the custody regression must be explicitly required, not only discovered'
  );
});
