import { ConflictException, ForbiddenException } from '@nestjs/common';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  decideAdministrationPolicy,
  decideAdministrationTarget,
  decideClinicalProjection,
  decideConsentPolicy,
  decideDuplicateDose,
  decideEmergencyWindow,
  decideIntentReplay,
  decideMedicationOrder,
  decideObligationItem,
  decideObligationPayer,
  hasFailedSafetyCheck,
  missingSafetyChecks,
  refusalException,
  safeIntervalStart,
} from './graph-clinical-policy-helper';

describe('graph-clinical-policy-helper pure decisions', () => {
  it('FR-011: a stored digest decides new, replay or conflict', () => {
    expect(decideIntentReplay(null, 'd1')).toBe('new');
    expect(decideIntentReplay(undefined, 'd1')).toBe('new');
    expect(decideIntentReplay('d1', 'd1')).toBe('replay');
    expect(decideIntentReplay('d0', 'd1')).toBe('conflict');
  });

  it('FR-002: the clinical projection needs the granted clinical read, never a role', () => {
    expect(decideClinicalProjection(true)).toBe('clinical');
    expect(decideClinicalProjection(false)).toBe('general');
  });

  it('FR-002: no published policy refuses with the registered code, a published one passes through', () => {
    const none = decideConsentPolicy(null);
    expect(none.ok).toBe(false);
    if (!none.ok) {
      const err = refusalException(none.refusal);
      expect(err).toBeInstanceOf(DomainException);
      expect((err as DomainException).code).toBe(
        ErrorCode.CLINICAL_CONSENT_POLICY_MISSING,
      );
    }
    const some = decideConsentPolicy({ id: 'p1', version_no: 3 });
    expect(some).toEqual({ ok: true, policy: { id: 'p1', version_no: 3 } });
  });

  it('US-07.3 / FR-003: an order needs prescriber authority', () => {
    expect(decideMedicationOrder({ prescriberAuthorised: true })).toBeNull();
    const refused = decideMedicationOrder({ prescriberAuthorised: false });
    expect(refused && refusalException(refused)).toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('US-07.4 / FR-004: wrong learner, then stale version, each refused with its code', () => {
    const base = {
      orderLearnerId: 'L1',
      requestedLearnerId: 'L1',
      orderVersionNo: 2,
      requestedVersion: 2,
      orderIsLatestVersion: true,
    };
    expect(decideAdministrationTarget(base)).toBeNull();
    expect(
      decideAdministrationTarget({ ...base, requestedLearnerId: 'L2' }),
    ).toMatchObject({ code: ErrorCode.CLINICAL_WRONG_LEARNER });
    expect(
      decideAdministrationTarget({ ...base, requestedVersion: 1 }),
    ).toMatchObject({ code: ErrorCode.CLINICAL_ORDER_VERSION_STALE });
    expect(
      decideAdministrationTarget({ ...base, orderIsLatestVersion: false }),
    ).toMatchObject({ code: ErrorCode.CLINICAL_ORDER_VERSION_STALE });
  });

  it('US-07.4 / FR-004: required checks must each be confirmed true and none failed', () => {
    const checks = [
      { check_code: 'RIGHT_DOSE', passed: true },
      { check_code: 'RIGHT_TIME', passed: true },
    ];
    expect(missingSafetyChecks(['RIGHT_DOSE', 'RIGHT_ROUTE'], checks)).toEqual([
      'RIGHT_ROUTE',
    ]);
    expect(hasFailedSafetyCheck(checks)).toBe(false);
    expect(
      hasFailedSafetyCheck([{ check_code: 'RIGHT_DOSE', passed: false }]),
    ).toBe(true);
    const policy = { canAdminister: true, requiredChecks: ['RIGHT_DOSE'] };
    expect(decideAdministrationPolicy(policy, checks).ok).toBe(true);
    expect(decideAdministrationPolicy(null, checks)).toMatchObject({
      ok: false,
      refusal: { code: ErrorCode.CLINICAL_ADMINISTRATION_POLICY_MISSING },
    });
    expect(
      decideAdministrationPolicy({ ...policy, canAdminister: false }, checks),
    ).toMatchObject({ ok: false, refusal: { kind: 'forbidden' } });
    expect(
      decideAdministrationPolicy(
        { ...policy, requiredChecks: ['RIGHT_ROUTE'] },
        checks,
      ),
    ).toMatchObject({
      ok: false,
      refusal: { code: ErrorCode.CLINICAL_CHECK_MISSING },
    });
  });

  it('US-07.4 / FR-004: a dose inside the safe interval is a duplicate', () => {
    const now = new Date('2026-11-10T12:00:00.000Z');
    expect(safeIntervalStart(now, 90).toISOString()).toBe(
      '2026-11-10T10:30:00.000Z',
    );
    expect(decideDuplicateDose({ administrationInsideInterval: false })).toBe(
      null,
    );
    expect(
      decideDuplicateDose({ administrationInsideInterval: true }),
    ).toMatchObject({ code: ErrorCode.CLINICAL_DUPLICATE_DOSE });
  });

  it('US-07.5 / FR-005: no current window refuses the emergency action', () => {
    expect(decideEmergencyWindow({ windowId: 'w1' })).toEqual({
      ok: true,
      window: { windowId: 'w1' },
    });
    expect(decideEmergencyWindow(null)).toMatchObject({
      ok: false,
      refusal: { kind: 'forbidden' },
    });
  });

  it('US-07.8 / FR-008: an obligation needs an approved item and payer authority', () => {
    expect(decideObligationItem({ approvedItem: true })).toBeNull();
    expect(decideObligationPayer({ payerAuthorised: true })).toBeNull();
    const item = decideObligationItem({ approvedItem: false });
    const payer = decideObligationPayer({ payerAuthorised: false });
    expect(item && refusalException(item)).toBeInstanceOf(ConflictException);
    expect(payer && refusalException(payer)).toBeInstanceOf(ConflictException);
  });
});
