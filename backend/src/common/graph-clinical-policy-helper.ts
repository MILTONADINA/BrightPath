import {
  ConflictException,
  ForbiddenException,
  type HttpException,
} from '@nestjs/common';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

/**
 * BPA-CLINICAL D2 (features/feature-07-clinical.md): the pure decision
 * functions for order, administration, consent, emergency and billing
 * boundaries. No I/O, no clock, no database: every fact a decision needs is
 * read by the calling service first and passed in. A decision answers `null`
 * (allowed) or one refusal; `refusalException` turns a refusal into the
 * registered HTTP exception, so the service writes nothing on a refusal.
 */
export type ClinicalRefusal =
  | { kind: 'domain'; code: ErrorCode; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'conflict'; message: string };

export function refusalException(refusal: ClinicalRefusal): HttpException {
  if (refusal.kind === 'domain') {
    return new DomainException(refusal.code, refusal.message);
  }
  return refusal.kind === 'forbidden'
    ? new ForbiddenException(refusal.message)
    : new ConflictException(refusal.message);
}

const domain = (code: ErrorCode, message: string): ClinicalRefusal => ({
  kind: 'domain',
  code,
  message,
});

export type IntentReplay = 'new' | 'replay' | 'conflict';

/**
 * FR-011: a stored effect digest answers a repeated intent. The same digest is
 * a replay (return the stored result); a different digest means the intent id
 * was reused for another effect (conflict). No stored row is a new effect.
 */
export function decideIntentReplay(
  storedDigest: string | null | undefined,
  digest: string,
): IntentReplay {
  if (storedDigest == null) return 'new';
  return storedDigest === digest ? 'replay' : 'conflict';
}

/** Which projection of a learner's health data an actor may read (FR-002). */
export function decideClinicalProjection(
  clinicalReadGranted: boolean,
): 'clinical' | 'general' {
  return clinicalReadGranted ? 'clinical' : 'general';
}

/** FR-002 / LB-07: no published consent/assent policy version, nothing is written. */
export function decideConsentPolicy<
  T extends { id: string; version_no: number },
>(
  current: T | null | undefined,
): { ok: true; policy: T } | { ok: false; refusal: ClinicalRefusal } {
  return current
    ? { ok: true, policy: current }
    : {
        ok: false,
        refusal: domain(
          ErrorCode.CLINICAL_CONSENT_POLICY_MISSING,
          'No consent/assent policy is published for this school',
        ),
      };
}

/** US-07.3: an order needs current prescriber authority for the medication. */
export function decideMedicationOrder(input: {
  prescriberAuthorised: boolean;
}): ClinicalRefusal | null {
  return input.prescriberAuthorised
    ? null
    : {
        kind: 'forbidden',
        message: 'Prescriber authority is required for this medication',
      };
}

/**
 * US-07.4: an administration names the order's own learner and its current
 * version. An order is not an administration, and a stale version is re-read.
 */
export function decideAdministrationTarget(input: {
  orderLearnerId: string;
  requestedLearnerId: string;
  orderVersionNo: number;
  requestedVersion: number;
  orderIsLatestVersion: boolean;
}): ClinicalRefusal | null {
  if (input.requestedLearnerId !== input.orderLearnerId) {
    return domain(
      ErrorCode.CLINICAL_WRONG_LEARNER,
      'The order is for another learner',
    );
  }
  if (
    input.requestedVersion !== input.orderVersionNo ||
    !input.orderIsLatestVersion
  ) {
    return domain(
      ErrorCode.CLINICAL_ORDER_VERSION_STALE,
      'Re-read the current order',
    );
  }
  return null;
}

export type SafetyCheck = { check_code: string; passed: boolean };

/** Required checks that are absent or not confirmed (passed must be exactly true). */
export function missingSafetyChecks(
  required: readonly string[],
  checks: readonly SafetyCheck[],
): string[] {
  return required.filter(
    (code) => !checks.some((c) => c.check_code === code && c.passed === true),
  );
}

/** True when any supplied check reports a failure. A failed check refuses the dose. */
export function hasFailedSafetyCheck(checks: readonly SafetyCheck[]): boolean {
  return checks.some((c) => c.passed !== true);
}

/**
 * US-07.4: with no administration policy nothing is recorded; without
 * administering authority the actor is refused; every required check must be
 * confirmed and none may have failed.
 */
export function decideAdministrationPolicy<
  T extends { canAdminister: boolean; requiredChecks: readonly string[] },
>(
  policy: T | null | undefined,
  checks: readonly SafetyCheck[],
): { ok: true; policy: T } | { ok: false; refusal: ClinicalRefusal } {
  if (!policy) {
    return {
      ok: false,
      refusal: domain(
        ErrorCode.CLINICAL_ADMINISTRATION_POLICY_MISSING,
        'No administration policy is configured',
      ),
    };
  }
  if (!policy.canAdminister) {
    return {
      ok: false,
      refusal: {
        kind: 'forbidden',
        message: 'Administering authority is required for this learner',
      },
    };
  }
  if (
    hasFailedSafetyCheck(checks) ||
    missingSafetyChecks(policy.requiredChecks, checks).length > 0
  ) {
    return {
      ok: false,
      refusal: domain(
        ErrorCode.CLINICAL_CHECK_MISSING,
        'Every required safety check must be confirmed',
      ),
    };
  }
  return { ok: true, policy };
}

/** Earliest instant at which a new dose of the same order group is no longer a duplicate. */
export function safeIntervalStart(
  now: Date,
  safeIntervalMinutes: number,
): Date {
  return new Date(now.getTime() - safeIntervalMinutes * 60_000);
}

/** US-07.4: an administration already inside the safe interval makes a second dose a duplicate. */
export function decideDuplicateDose(input: {
  administrationInsideInterval: boolean;
}): ClinicalRefusal | null {
  return input.administrationInsideInterval
    ? domain(
        ErrorCode.CLINICAL_DUPLICATE_DOSE,
        'An administration was recorded inside the safe interval',
      )
    : null;
}

/**
 * US-07.5: an emergency action needs a current emergency or break-glass window
 * for this actor. An app alert alone never verifies safety or authorises care.
 */
export function decideEmergencyWindow<T extends { windowId: string }>(
  window: T | null | undefined,
): { ok: true; window: T } | { ok: false; refusal: ClinicalRefusal } {
  return window
    ? { ok: true, window }
    : {
        ok: false,
        refusal: {
          kind: 'forbidden',
          message: 'No current emergency or break-glass window for this actor',
        },
      };
}

/** US-07.8: an obligation needs an approved item in the exact currency. */
export function decideObligationItem(input: {
  approvedItem: boolean;
}): ClinicalRefusal | null {
  return input.approvedItem
    ? null
    : {
        kind: 'conflict',
        message: 'No approved clinical service item for this currency',
      };
}

/** US-07.8: the payer must hold current authority; completing an encounter never implies it. */
export function decideObligationPayer(input: {
  payerAuthorised: boolean;
}): ClinicalRefusal | null {
  return input.payerAuthorised
    ? null
    : { kind: 'conflict', message: 'Payer has no current authority' };
}

/**
 * FR-011: an obligation whose hand-off to finance is pending or indeterminate is
 * not repeatable. A new intent for the same encounter and item is refused until
 * the earlier one is reconciled, so a lost dispatch response never double-charges.
 */
export function decideObligationRepeat(input: {
  unreconciledPrior: boolean;
}): ClinicalRefusal | null {
  return input.unreconciledPrior
    ? {
        kind: 'conflict',
        message:
          'An earlier obligation for this service has an unknown dispatch outcome; reconcile it first',
      }
    : null;
}
