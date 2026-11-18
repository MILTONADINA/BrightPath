// Moved from backend/src/auth/roles.guard.spec.ts (INV-VERIFY-010): the
// checked-in feature-93 mutation record lives under docs/, which the canonical
// backend receipt never mounts. The guard-removal drill itself stays in jest;
// this half proves the record names G93-RENEW-ACTOR and never claims a drill
// result it did not run. Assertions are verbatim (TypeScript types stripped).
// Enforces INV-TENANCY-002 (cited by the original spec) under INV-VERIFY-010 gate [83].
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO } from './repo.mjs';
import { expect, it } from './jest-compat.mjs';

const __dirname = join(REPO, 'backend/src/auth');

it('BP-BLUEPRINT-0491-AC-001 the G93-RENEW-ACTOR mutation record never claims a drill result it did not run', () => {
  // The checked-in record names this guard and never claims a drill result
  // it did not run.
  const records = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../../../docs/audit/guard-mutations/feature-93-mutation-records.json',
      ),
      'utf8',
    ),
  );
  const record = records.mutation_records.find(
    (r) => r.guard_id === 'G93-RENEW-ACTOR',
  );
  expect(record).toBeDefined();
  expect(record.drill_status).not.toBe('SURVIVED');
  if (record.drill_status === 'KILLED') {
    expect(record.failing_tests.length).toBeGreaterThan(0);
    expect(record.restoring_change).toBeTruthy();
  }
});
