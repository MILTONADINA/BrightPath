import {
  approveRun,
  assertExportAllowed,
  invalidateApproval,
  isApprovalCurrent,
  PayrollRunRef,
} from './payroll-approval';

const run: PayrollRunRef = {
  id: 'run-1',
  version: 1,
  cohortDigest: 'sha256:cohort-1',
  calculationDigest: 'sha256:calc-1',
};

const request = (
  overrides: Partial<Parameters<typeof approveRun>[0]> = {},
) => ({
  run,
  preparerId: 'prep',
  approverId: 'appr',
  approverCapabilities: ['payroll.approve'],
  policy: { separationOfDuties: true },
  approvedAt: '2026-03-31T10:00:00Z',
  ...overrides,
});

describe('US-29.3: payroll approval binds the exact cohort and calculation', () => {
  it('FR-001: the preparer cannot self-approve where the profile forbids it', () => {
    expect(approveRun(request({ approverId: 'prep' }), [])).toEqual({
      ok: false,
      code: 'payroll.self_approval_denied',
    });
  });

  it('FR-001: a second authorized approver binds the cohort and calculation digests', () => {
    const outcome = approveRun(request(), []);
    if (!outcome.ok) throw new Error('expected approval');
    expect(outcome.approval).toMatchObject({
      runId: 'run-1',
      runVersion: 1,
      approverId: 'appr',
      cohortDigest: 'sha256:cohort-1',
      calculationDigest: 'sha256:calc-1',
      approvedAt: '2026-03-31T10:00:00Z',
      status: 'APPROVED',
    });
  });

  it('FR-001: a missing separation policy refuses instead of assuming a default', () => {
    expect(
      approveRun(request({ policy: { separationOfDuties: undefined } }), []),
    ).toEqual({
      ok: false,
      code: 'payroll.approval_policy_missing',
    });
  });

  it('FR-001: approval requires the payroll.approve capability; a role label is not enough', () => {
    expect(
      approveRun(request({ approverCapabilities: ['owner', 'principal'] }), []),
    ).toEqual({
      ok: false,
      code: 'payroll.capability_missing',
    });
  });

  it('FR-002: a source change after review invalidates the approval and export is refused', () => {
    const outcome = approveRun(request(), []);
    if (!outcome.ok) throw new Error('expected approval');
    const changed: PayrollRunRef = {
      ...run,
      version: 2,
      calculationDigest: 'sha256:calc-2',
    };
    expect(isApprovalCurrent(outcome.approval, changed)).toBe(false);
    const invalid = invalidateApproval(outcome.approval);
    expect(invalid).toMatchObject({
      status: 'INVALIDATED',
      invalidatedReason: 'SOURCE_CHANGED',
    });
    expect(assertExportAllowed([invalid], run)).toEqual({
      ok: false,
      code: 'payroll.approval_stale',
    });
    expect(outcome.approval.status).toBe('APPROVED');
  });

  it('FR-002: a lost acknowledgement replays the same approval and a second approval by the same approver adds nothing', () => {
    const first = approveRun(request(), []);
    if (!first.ok) throw new Error('expected approval');
    const replay = approveRun(request(), [first.approval]);
    if (!replay.ok) throw new Error('expected replay');
    expect(replay.replay).toBe(true);
    expect(replay.approval).toBe(first.approval);
  });

  it('FR-002: export is allowed only while an approval binds the current run digests', () => {
    const outcome = approveRun(request(), []);
    if (!outcome.ok) throw new Error('expected approval');
    expect(assertExportAllowed([outcome.approval], run)).toEqual({ ok: true });
  });
});
