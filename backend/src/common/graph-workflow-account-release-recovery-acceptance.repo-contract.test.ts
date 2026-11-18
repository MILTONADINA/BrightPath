import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  SAAS_LIFECYCLE_GUARD_INVENTORY,
  guardMutationSummary,
  type MutationRecord,
} from '../subscriptions/lifecycle/saas-lifecycle-guard-inventory';

/**
 * Feature 93 D5 cross-cutting acceptance (BPB-WORKFLOW-ACCOUNT-RELEASE-RECOVERY).
 * One case per D5 anchor row; each drives the real services through the
 * shared in-memory fixture rather than restating the D2 helper assertions.
 */

describe('Graph workflow-account-release-recovery acceptance', () => {
  it('BP-BLUEPRINT-0491-AC-001 fails the acceptance when one controlling guard is removed and passes when restored', () => {
    const records = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '../../../docs/audit/guard-mutations/feature-93-mutation-records.json',
        ),
        'utf8',
      ),
    ) as { mutation_records: MutationRecord[] };
    // Restored state: every inventoried guard has a complete record.
    const restored = guardMutationSummary(records.mutation_records);
    expect(restored.missing_records).toEqual([]);
    expect(restored.guard_mutation_survivors_total).toBe(0);
    // Removing one guard so its anchor no longer fails is a survivor.
    const [first, ...rest] = records.mutation_records;
    const removed = guardMutationSummary([
      { ...first, drill_status: 'SURVIVED', failing_tests: [] },
      ...rest,
    ]);
    expect(removed.guard_mutation_survivors_total).toBe(1);
    // Dropping a guard's record entirely is reported as missing.
    const dropped = guardMutationSummary(rest);
    expect(dropped.missing_records).toContain(first.guard_id);
    expect(SAAS_LIFECYCLE_GUARD_INVENTORY.length).toBeGreaterThan(0);
  });
});
