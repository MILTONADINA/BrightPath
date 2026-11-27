import {
  guardMutationSummary,
  SAAS_LIFECYCLE_GUARD_INVENTORY,
} from './saas-lifecycle-guard-inventory';

describe('guardMutationSummary', () => {
  it('counts survivors, missing records and incomplete kills', () => {
    const first = SAAS_LIFECYCLE_GUARD_INVENTORY[0];
    const summary = guardMutationSummary([
      {
        guard_id: first.guard_id,
        mutation: 'drop',
        failing_tests: [],
        restoring_change: null,
        drill_status: 'KILLED',
      },
      {
        guard_id: 'extra',
        mutation: 'drop',
        failing_tests: [],
        restoring_change: null,
        drill_status: 'SURVIVED',
      },
      {
        guard_id: 'later',
        mutation: 'drop',
        failing_tests: [],
        restoring_change: null,
        drill_status: 'NOT_RUN',
      },
    ]);
    expect(summary.guard_mutation_survivors_total).toBe(1);
    expect(summary.not_run).toEqual(['later']);
    expect(summary.incomplete_kills).toEqual([first.guard_id]);
    expect(summary.missing_records).not.toContain(first.guard_id);
  });
});
