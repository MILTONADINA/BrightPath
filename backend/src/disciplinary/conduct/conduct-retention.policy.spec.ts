import {
  assertNotHeld,
  executeRetentionPlan,
  suppressSmallCells,
  type RetentionPlan,
} from './conduct-retention.policy';
import { ConductGateError } from './conduct-errors';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

/**
 * FR-014 / US-60.8 — one reviewed synthetic plan with one purge, one held item and
 * one sealed item: only the allowed copy is purged, the hold prevents
 * destruction, sealing denies ordinary reads without pretending deletion, each
 * copy has a state, and aggregates cannot identify a learner.
 */
describe('FR-014 retention plan purges, holds and seals truthfully', () => {
  const plan: RetentionPlan = {
    id: 'plan-1',
    approvedBy: 'records-officer-1',
    legalBasisRef: 'policy-ref-synthetic-001',
    steps: [
      { copy: 'projection', action: 'purge', itemId: 'item-purge' },
      { copy: 'evidence', action: 'purge', itemId: 'item-held' },
      { copy: 'export', action: 'seal', itemId: 'item-sealed' },
    ],
  };
  const held = new Set(['item-held']);

  it('purges only the allowed copy and never destroys the held item', () => {
    const outcomes = executeRetentionPlan(plan, held);

    expect(outcomes.find((o) => o.itemId === 'item-purge')).toMatchObject({
      state: 'purged',
      ordinaryReadAllowed: false,
    });
    expect(outcomes.find((o) => o.itemId === 'item-held')).toMatchObject({
      state: 'retained_held',
    });
  });

  it('seals an item so ordinary reads deny without marking it deleted', () => {
    const sealed = executeRetentionPlan(plan, held).find(
      (o) => o.itemId === 'item-sealed',
    );
    expect(sealed).toMatchObject({
      state: 'sealed',
      ordinaryReadAllowed: false,
    });
  });

  it('refuses a purge a legal hold blocks rather than silently skipping it', () => {
    expect(codeOf(() => assertNotHeld('item-held', held))).toBe(
      'RETENTION_HELD',
    );
    expect(() => assertNotHeld('item-purge', held)).not.toThrow();
  });

  it('refuses a plan with no approver or no cited legal basis (no period is invented)', () => {
    expect(
      codeOf(() => executeRetentionPlan({ ...plan, legalBasisRef: '' }, held)),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() => executeRetentionPlan({ ...plan, approvedBy: ' ' }, held)),
    ).toBe('POLICY_MISSING');
  });

  it('marks a backup copy as an explicit exception rather than a silent success', () => {
    const outcomes = executeRetentionPlan(
      {
        ...plan,
        steps: [{ copy: 'backup', action: 'purge', itemId: 'item-purge' }],
      },
      new Set(),
    );
    expect(outcomes[0].state).toBe('exception_backup_pending');
  });
});

/**
 * US-60.8 — aggregate differencing cannot identify a protected learner. The
 * suppression threshold comes from policy and has no default.
 */
describe('US-60.8 aggregate differencing cannot identify a learner', () => {
  const cells = [
    { label: 'grade-6', count: 2 },
    { label: 'grade-7', count: 9 },
    { label: 'grade-8', count: 12 },
  ];

  it('withholds a cell below the policy threshold', () => {
    const out = suppressSmallCells(cells, 5);
    expect(out.find((c) => c.label === 'grade-6')?.count).toBeNull();
  });

  it('withholds a complementary cell so a single small cell cannot be subtracted', () => {
    const out = suppressSmallCells(cells, 5);
    // The smallest surviving cell is also withheld to block subtraction.
    expect(out.find((c) => c.label === 'grade-7')?.count).toBeNull();
    expect(out.find((c) => c.label === 'grade-8')?.count).toBe(12);
  });

  it('refuses to aggregate without a policy-supplied threshold', () => {
    expect(codeOf(() => suppressSmallCells(cells, undefined))).toBe(
      'POLICY_MISSING',
    );
  });
});
