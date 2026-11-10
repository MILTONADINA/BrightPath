import {
  freezeCohort,
  detectSourceChange,
  isInFrozenCohort,
  openLinkedVersion,
  PayrollCohortMember,
} from './payroll-cohort';

const member = (
  employeeId: string,
  overrides: Partial<PayrollCohortMember> = {},
): PayrollCohortMember => ({
  employeeId,
  employmentVersionId: `ev-${employeeId}`,
  compensationVersionId: `cv-${employeeId}`,
  payeeAccountId: `pa-${employeeId}`,
  inputsDigest: `sha256:in-${employeeId}`,
  ...overrides,
});

const base = {
  runId: 'run-1',
  version: 1,
  parentRunId: null,
  periodStart: '2026-03-01',
  periodEnd: '2026-03-31',
};

describe('US-29.2: payroll cohort freeze and source snapshot', () => {
  it('FR-005: freezes exactly one sorted, immutable cohort with a stable digest', () => {
    const outcome = freezeCohort({
      ...base,
      members: [member('emp-b'), member('emp-a')],
    });
    if (!outcome.ok) throw new Error('expected freeze');
    const { snapshot } = outcome;
    expect(snapshot.members.map((m) => m.employeeId)).toEqual([
      'emp-a',
      'emp-b',
    ]);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.members[0])).toBe(true);
    const again = freezeCohort({
      ...base,
      members: [member('emp-a'), member('emp-b')],
    });
    if (!again.ok) throw new Error('expected freeze');
    expect(again.snapshot.cohortDigest).toBe(snapshot.cohortDigest);
  });

  it('FR-005: refuses an empty or duplicated cohort instead of freezing a partial one', () => {
    expect(freezeCohort({ ...base, members: [] })).toEqual({
      ok: false,
      code: 'payroll.cohort_empty',
    });
    expect(
      freezeCohort({ ...base, members: [member('emp-a'), member('emp-a')] }),
    ).toEqual({ ok: false, code: 'payroll.cohort_duplicate' });
  });

  it('FR-006: a compensation, time or payee change after the freeze leaves the approved snapshot unchanged', () => {
    const outcome = freezeCohort({ ...base, members: [member('emp-a')] });
    if (!outcome.ok) throw new Error('expected freeze');
    const before = outcome.snapshot.cohortDigest;
    const change = detectSourceChange(outcome.snapshot, [
      member('emp-a', { compensationVersionId: 'cv-2' }),
    ]);
    expect(change).toEqual({
      changed: true,
      added: [],
      removed: [],
      modified: ['emp-a'],
    });
    expect(outcome.snapshot.cohortDigest).toBe(before);
    expect(outcome.snapshot.members[0].compensationVersionId).toBe('cv-emp-a');
  });

  it('FR-006: a stale source opens a new linked version and no unlisted employee enters the run', () => {
    const outcome = freezeCohort({ ...base, members: [member('emp-a')] });
    if (!outcome.ok) throw new Error('expected freeze');
    const current = [
      member('emp-a', { payeeAccountId: 'pa-new' }),
      member('emp-late'),
    ];
    const next = openLinkedVersion(outcome.snapshot, 'run-1.v2', current);
    if (!next.ok) throw new Error('expected linked version');
    expect(next.snapshot.version).toBe(2);
    expect(next.snapshot.parentRunId).toBe('run-1');
    expect(isInFrozenCohort(outcome.snapshot, 'emp-late')).toBe(false);
    expect(isInFrozenCohort(next.snapshot, 'emp-late')).toBe(true);
    expect(outcome.snapshot.members.map((m) => m.employeeId)).toEqual([
      'emp-a',
    ]);
  });

  it('FR-006: no source change means no new version is opened', () => {
    const outcome = freezeCohort({ ...base, members: [member('emp-a')] });
    if (!outcome.ok) throw new Error('expected freeze');
    expect(
      openLinkedVersion(outcome.snapshot, 'run-1.v2', [member('emp-a')]),
    ).toEqual({
      ok: false,
      code: 'payroll.cohort_changed',
    });
  });
});
