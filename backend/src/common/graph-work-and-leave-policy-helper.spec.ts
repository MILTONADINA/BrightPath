import { Prisma } from '@prisma/client';
import {
  assessmentAllowed,
  captureAdmission,
  checkEffectiveAfter,
  checkExpectedVersion,
  classifyDay,
  forbiddenEffectKeys,
  ledgerBalance,
  leaveDecisionAllowed,
  payrollAdmission,
  projectLeaveRequest,
  rangesOverlap,
  TIME_RECORD_KINDS,
  timesheetApprovable,
  verifyCardCapture,
  verifyQrCapture,
} from './graph-work-and-leave-policy-helper';

const D = (v: string | number) => new Prisma.Decimal(v);

describe('graph-work-and-leave policy', () => {
  it('BP-EMPLOYMENT-CHANGE-AC-001 Concurrent term change is rejected on a stale base', () => {
    expect(checkExpectedVersion(3, 3)).toEqual({ ok: true });
    expect(checkExpectedVersion(4, 3)).toEqual({
      ok: false,
      code: 'WORK_LEAVE.VERSION.STALE',
    });
    expect(checkEffectiveAfter('2026-02-01', '2026-02-01')).toEqual({
      ok: false,
      code: 'WORK_LEAVE.EFFECTIVE.OVERLAP',
    });
    expect(checkEffectiveAfter('2026-02-01', '2026-03-01').ok).toBe(true);
    expect(
      rangesOverlap(
        { starts_on: '2026-01-01', ends_on: null },
        { starts_on: '2027-01-01', ends_on: null },
      ),
    ).toBe(true);
    expect(
      rangesOverlap(
        { starts_on: '2026-01-01', ends_on: '2026-06-30' },
        { starts_on: '2026-07-01', ends_on: null },
      ),
    ).toBe(false);
  });

  it('BP-EMPLOYMENT-CLOCK-BIOMETRIC-AC-001 Biometric capture is off and never enrolled through ordinary access', () => {
    expect(captureAdmission('BIOMETRIC', null).ok).toBe(false);
    expect(
      captureAdmission('BIOMETRIC', {
        enabled: true,
        impact_assessment_id: 'IA-1',
        accessible_alternative_id: null,
      }).ok,
    ).toBe(false);
    expect(
      captureAdmission('BIOMETRIC', {
        enabled: true,
        impact_assessment_id: 'IA-1',
        accessible_alternative_id: 'ALT-1',
      }).ok,
    ).toBe(true);
  });

  it('BP-EMPLOYMENT-CLOCK-CARD-AC-001 A reassigned or duplicated card cannot clock another employee', () => {
    expect(
      verifyCardCapture({
        readAlreadyUsed: false,
        currentHolderStaffId: 'B',
        claimedStaffId: 'A',
      }),
    ).toBe('UNTRUSTED_PERSON');
    expect(
      verifyCardCapture({
        readAlreadyUsed: false,
        currentHolderStaffId: null,
        claimedStaffId: 'A',
      }),
    ).toBe('UNTRUSTED_PERSON');
    expect(
      verifyCardCapture({
        readAlreadyUsed: true,
        currentHolderStaffId: 'A',
        claimedStaffId: 'A',
      }),
    ).toBe('UNTRUSTED_REPLAY');
    expect(
      verifyCardCapture({
        readAlreadyUsed: false,
        currentHolderStaffId: 'A',
        claimedStaffId: 'A',
      }),
    ).toBe('TRUSTED');
  });

  it('BP-EMPLOYMENT-CLOCK-LOCATION-AC-001 Location is not collected by ordinary attendance', () => {
    expect(captureAdmission('MANUAL', null).ok).toBe(true);
    expect(captureAdmission('LOCATION', null).ok).toBe(false);
    expect(
      captureAdmission('LOCATION', {
        enabled: false,
        impact_assessment_id: 'IA',
        accessible_alternative_id: 'ALT',
      }).ok,
    ).toBe(false);
    expect(
      classifyDay({ scheduled: true, onLeave: false, observationStates: [] }),
    ).toBe('TIME_EVIDENCE_UNRESOLVED');
  });

  it('BP-EMPLOYMENT-CLOCK-MANUAL-AC-001 Manual entry records source, uncertainty and corrections', () => {
    expect(captureAdmission('MANUAL', null)).toEqual({ ok: true });
    expect(
      classifyDay({
        scheduled: true,
        onLeave: false,
        observationStates: ['DISPUTED'],
      }),
    ).toBe('DISPUTED');
  });

  it('BP-EMPLOYMENT-CLOCK-QR-AC-001 A copied or replayed QR creates no trusted clock event', () => {
    const base = {
      nonceAlreadyUsed: false,
      boundDeviceId: 'dev-1',
      presentedDeviceId: 'dev-1',
      boundStaffId: 'A',
      claimedStaffId: 'A',
    };
    expect(verifyQrCapture(base)).toBe('TRUSTED');
    expect(verifyQrCapture({ ...base, nonceAlreadyUsed: true })).toBe(
      'UNTRUSTED_REPLAY',
    );
    expect(verifyQrCapture({ ...base, presentedDeviceId: 'dev-2' })).toBe(
      'UNTRUSTED_DEVICE',
    );
    expect(verifyQrCapture({ ...base, claimedStaffId: 'B' })).toBe(
      'UNTRUSTED_PERSON',
    );
    expect(verifyQrCapture({ ...base, boundDeviceId: null })).toBe(
      'UNTRUSTED_DEVICE',
    );
  });

  it('BP-EMPLOYMENT-LEAVE-AC-001 Leave races reconcile to one state and exact balance with confidentiality', () => {
    const balance = ledgerBalance([
      { days: '21' },
      { days: '-20' },
      { days: '0.5' },
      { days: '-0.5' },
    ]);
    expect(balance.toFixed(2)).toBe('1.00');
    const base = {
      requesterUserId: 'r',
      deciderUserId: 'd',
      conflicted: false,
      requestedDays: D(1),
      available: D(1),
    };
    expect(
      leaveDecisionAllowed({ ...base, outcome: 'APPROVED', approvedDays: D(1) })
        .ok,
    ).toBe(true);
    expect(
      leaveDecisionAllowed({
        ...base,
        outcome: 'APPROVED',
        approvedDays: D(1),
        available: D(0),
      }),
    ).toEqual({ ok: false, code: 'WORK_LEAVE.BALANCE.INSUFFICIENT' });
    expect(
      leaveDecisionAllowed({
        ...base,
        deciderUserId: 'r',
        outcome: 'APPROVED',
        approvedDays: D(1),
      }),
    ).toEqual({ ok: false, code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
    expect(
      leaveDecisionAllowed({
        ...base,
        conflicted: null,
        outcome: 'APPROVED',
        approvedDays: D(1),
      }),
    ).toEqual({ ok: false, code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
    const row = {
      id: 'x',
      staff_id: 's',
      category: 'BEREAVEMENT',
      start_date: '2026-04-01',
      end_date: '2026-04-01',
      state: 'REQUESTED',
      days: '1',
      leave_type_code: 'BEREAVEMENT',
      reason: 'family',
    };
    expect(projectLeaveRequest(row, 'MANAGER')).not.toHaveProperty('reason');
    expect(projectLeaveRequest(row, 'PAYROLL')).not.toHaveProperty(
      'leave_type_code',
    );
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-001 Ratings and absence never change pay or employment', () => {
    expect(
      forbiddenEffectKeys({ ratings: [], pay: 1, discipline: true }),
    ).toEqual(['pay', 'discipline']);
    expect(forbiddenEffectKeys({ ratings: [] })).toEqual([]);
  });

  it('BP-EMPLOYMENT-TIME-EVIDENCE-AC-001 Missing clock event is unresolved evidence, not absence', () => {
    expect(TIME_RECORD_KINDS).toEqual([
      'SCHEDULED',
      'OBSERVED',
      'APPROVED_TIMESHEET',
      'LEAVE',
      'PAYROLL_INPUT',
    ]);
    expect(
      classifyDay({ scheduled: true, onLeave: false, observationStates: [] }),
    ).toBe('TIME_EVIDENCE_UNRESOLVED');
    expect(
      classifyDay({ scheduled: true, onLeave: true, observationStates: [] }),
    ).toBe('LEAVE');
    expect(
      classifyDay({ scheduled: false, onLeave: false, observationStates: [] }),
    ).toBe('NOT_SCHEDULED');
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-AC-001 Clock events and schedules cannot self-approve a timesheet', () => {
    const base = {
      approverUserId: 'm',
      subjectUserId: 's',
      currentVersion: 2,
      expectedVersion: 2,
      needsReviewEntryIds: ['e1', 'e2'],
      reviewedEntryIds: ['e1', 'e2'],
    };
    expect(timesheetApprovable(base).ok).toBe(true);
    expect(timesheetApprovable({ ...base, reviewedEntryIds: ['e1'] })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.REVIEW.REQUIRED',
    });
    expect(timesheetApprovable({ ...base, expectedVersion: 1 })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.VERSION.STALE',
    });
    expect(timesheetApprovable({ ...base, approverUserId: 's' })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.SEPARATION_OF_DUTIES',
    });
  });

  it('BP-EMPLOYMENT-WORK-SCHEDULE-AC-001 A schedule is planned work and changes keep the prior schedule', () => {
    expect(checkEffectiveAfter('2026-03-02', '2026-04-06').ok).toBe(true);
    expect(checkEffectiveAfter('2026-03-02', '2026-03-01').ok).toBe(false);
  });

  it('BP-PAYROLL-TIME-INPUT-AC-001 Only approved versioned time enters a payroll cohort', () => {
    const base = {
      cohortFrozen: true,
      sourceState: 'APPROVED',
      sourceIsCurrentVersion: true,
      existingInputId: null,
      adjustsId: null,
    };
    expect(payrollAdmission(base).ok).toBe(true);
    expect(payrollAdmission({ ...base, cohortFrozen: null })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.COHORT.NOT_FROZEN',
    });
    expect(payrollAdmission({ ...base, sourceState: 'PREPARED' })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.SOURCE.NOT_APPROVED',
    });
    expect(
      payrollAdmission({ ...base, sourceIsCurrentVersion: false }),
    ).toEqual({ ok: false, code: 'WORK_LEAVE.VERSION.CONFLICT' });
    expect(payrollAdmission({ ...base, existingInputId: 'p1' })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.VERSION.CONFLICT',
    });
    expect(
      payrollAdmission({ ...base, existingInputId: 'p1', adjustsId: 'p1' }).ok,
    ).toBe(true);
  });

  it('BP-EMPLOYMENT-PERFORMANCE-AC-002 Assessments record exact criteria, refuse conflicts and keep one version on replay', () => {
    const base = {
      assessorUserId: 'a',
      subjectUserId: 's',
      conflicted: false,
      criteriaState: 'PUBLISHED',
      criteriaIsLatest: true,
      purpose: 'DEVELOPMENT',
      criteriaPurpose: 'DEVELOPMENT',
    };
    expect(assessmentAllowed(base).ok).toBe(true);
    expect(assessmentAllowed({ ...base, assessorUserId: 's' })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.SEPARATION_OF_DUTIES',
    });
    expect(assessmentAllowed({ ...base, conflicted: true })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.CONFLICT_OF_INTEREST',
    });
    expect(assessmentAllowed({ ...base, criteriaIsLatest: false })).toEqual({
      ok: false,
      code: 'WORK_LEAVE.CRITERIA.STALE',
    });
    expect(
      assessmentAllowed({ ...base, criteriaPurpose: 'PERFORMANCE_REVIEW' }),
    ).toEqual({ ok: false, code: 'WORK_LEAVE.PURPOSE.MISMATCH' });
  });
});
