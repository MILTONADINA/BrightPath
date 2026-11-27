import { ErrorCode } from '../common/errors/error-codes';

/**
 * BP-ACTIVITY-* policy decisions (features/feature-03-activities.md, FR-002 to
 * FR-006). Pure functions over facts that the caller has already read from the
 * consent, custody, scan and version owners at commit time. No I/O, no defaults:
 * anything not affirmatively granted is denied with a typed code.
 */

export type ConsentState = 'GRANTED' | 'MISSING' | 'REVOKED';
export type CustodyState = 'RESOLVED' | 'UNRESOLVED';
export type ScanState = 'USABLE' | 'PENDING' | 'INFECTED' | 'UNKNOWN';

export type PolicyDecision =
  { allowed: true } | { allowed: false; code: ErrorCode };

const ALLOW: PolicyDecision = { allowed: true };
const deny = (code: ErrorCode): PolicyDecision => ({ allowed: false, code });

/** FR-002: consent, then custody, then eligibility; first failing fact refuses. */
export function decideParticipation(input: {
  consent: ConsentState;
  custody: CustodyState;
  learnerActiveInLeaf: boolean;
}): PolicyDecision {
  if (input.consent !== 'GRANTED')
    return deny(ErrorCode.ACTIVITY_CONSENT_MISSING);
  if (input.custody !== 'RESOLVED')
    return deny(ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED);
  if (!input.learnerActiveInLeaf) return deny(ErrorCode.ACTIVITY_NOT_ELIGIBLE);
  return ALLOW;
}

/** FR-003: a schedule change must name the version it was based on. */
export function decideEventChange(input: {
  baseVersion: number;
  currentVersion: number;
}): PolicyDecision {
  return input.baseVersion === input.currentVersion
    ? ALLOW
    : deny(ErrorCode.ACTIVITY_STALE_BASE_VERSION);
}

/** FR-004: only the configured corrector, and only against the current source version. */
export function decideResultCorrection(input: {
  isConfiguredCorrector: boolean;
  sourceVersion: number;
  currentVersion: number;
}): PolicyDecision {
  if (!input.isConfiguredCorrector)
    return deny(ErrorCode.ACTIVITY_CORRECTOR_REQUIRED);
  return input.sourceVersion === input.currentVersion
    ? ALLOW
    : deny(ErrorCode.ACTIVITY_STALE_SOURCE);
}

/**
 * FR-005: a recognition projection needs current consent and exactly the
 * audience that consent covers. A missing granted audience fails closed.
 */
export function decideRecognitionPublish(input: {
  consent: ConsentState;
  requestedAudience: string;
  grantedAudience: string | null;
}): PolicyDecision {
  if (input.consent !== 'GRANTED')
    return deny(ErrorCode.ACTIVITY_CONSENT_REVOKED);
  if (
    input.grantedAudience === null ||
    input.requestedAudience !== input.grantedAudience
  ) {
    return deny(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
  }
  return ALLOW;
}

/**
 * FR-006: consent, then scan usability, then audience. Enrolment or a result
 * never reaches this function as a substitute for consent.
 */
export function decideMediaPublish(input: {
  consent: ConsentState;
  scan: ScanState;
  requestedAudience: string;
  grantedAudience: string | null;
}): PolicyDecision {
  if (input.consent !== 'GRANTED')
    return deny(ErrorCode.ACTIVITY_CONSENT_REVOKED);
  if (input.scan !== 'USABLE') return deny(ErrorCode.ACTIVITY_SCAN_UNUSABLE);
  return decideRecognitionPublish({
    consent: 'GRANTED',
    requestedAudience: input.requestedAudience,
    grantedAudience: input.grantedAudience,
  });
}
