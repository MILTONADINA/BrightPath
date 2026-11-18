import { readFileSync } from 'fs';
import { join } from 'path';
import {
  REPLAY_CASES,
  SAAS_LIFECYCLE_TRANSITIONS,
  guardMutationSummary,
  type MutationRecord,
} from './saas-lifecycle-guard-inventory';

const ROOT = join(__dirname, '../../../..');
// Anchors are repository-relative ('backend/...'); resolve them from this
// package root so the canonical backend-only mount reads the same files.
const RECORDS = join(
  ROOT,
  'docs/audit/guard-mutations/feature-93-mutation-records.json',
);

/** US-93.3, FR-005, FR-006: every controlling guard has an anchor and a record. */
describe('US-93.3 / FR-005 / FR-006 guard inventory and mutation records', () => {
  it('FR-006 the record artifact covers every guard and the full replay matrix', () => {
    const doc = JSON.parse(readFileSync(RECORDS, 'utf8')) as {
      replay_matrix: Record<string, Record<string, string>>;
      mutation_records: MutationRecord[];
    };
    for (const t of SAAS_LIFECYCLE_TRANSITIONS) {
      expect(Object.keys(doc.replay_matrix[t]).sort()).toEqual(
        [...REPLAY_CASES].sort(),
      );
    }
    const summary = guardMutationSummary(doc.mutation_records);
    expect(summary.missing_records).toEqual([]);
    expect(summary.incomplete_kills).toEqual([]);
    expect(summary.guard_mutation_survivors_total).toBe(0);
  });
});
