import { existsSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import {
  REPLAY_CASES,
  SAAS_LIFECYCLE_GUARD_INVENTORY,
  SAAS_LIFECYCLE_TRANSITIONS,
  guardMutationSummary,
  type MutationRecord,
} from './saas-lifecycle-guard-inventory';

const ROOT = join(__dirname, '../../../..');
// Anchors are repository-relative ('backend/...'); resolve them from this
// package root so the canonical backend-only mount reads the same files.
const BACKEND_ROOT = join(__dirname, '../../..');
const RECORDS = join(
  ROOT,
  'docs/audit/guard-mutations/feature-93-mutation-records.json',
);

/** US-93.3, FR-005, FR-006: every controlling guard has an anchor and a record. */
describe('US-93.3 / FR-005 / FR-006 guard inventory and mutation records', () => {
  it('FR-005 every transition has at least one inventoried guard with an anchor', () => {
    for (const t of SAAS_LIFECYCLE_TRANSITIONS) {
      expect(
        SAAS_LIFECYCLE_GUARD_INVENTORY.some((g) => g.transition === t),
      ).toBe(true);
    }
    const ids = SAAS_LIFECYCLE_GUARD_INVENTORY.map((g) => g.guard_id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('FR-005 every anchor names an existing spec file and test', () => {
    for (const g of SAAS_LIFECYCLE_GUARD_INVENTORY) {
      for (const anchor of g.anchors) {
        const [file, name] = anchor.split(' :: ');
        const path = join(BACKEND_ROOT, relative('backend', file));
        expect(existsSync(path)).toBe(true);
        expect(readFileSync(path, 'utf8')).toContain(name);
      }
    }
  });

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

  it('US-93.3 a surviving mutation is counted and a kill must name its evidence', () => {
    const s = guardMutationSummary([
      {
        guard_id: 'G93-ADMIT-EXACT',
        mutation: 'remove',
        failing_tests: [],
        restoring_change: null,
        drill_status: 'SURVIVED',
      },
      {
        guard_id: 'G93-PROTOTYPE',
        mutation: 'remove',
        failing_tests: [],
        restoring_change: null,
        drill_status: 'KILLED',
      },
    ]);
    expect(s.guard_mutation_survivors_total).toBe(1);
    expect(s.incomplete_kills).toEqual(['G93-PROTOTYPE']);
  });
});
