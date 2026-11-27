import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-011 / US-85.6: a QR challenge is short-lived, bound to one session and offering
 * and issued by an authorised lecturer. The enrolled learner's authenticated app
 * returns a one-use response. NestJS checks expiry, replay, tenant, school, session,
 * enrolment and risk. An admissible response becomes a typed check-in signal that
 * enters review; it never records presence, and never overwrites a lecturer
 * correction. Knowing or photographing the code is not proof of presence.
 */
export interface QrChallenge {
  challengeId: string;
  tenantId: string;
  schoolId: string;
  sessionId: string;
  offeringId: string;
  issuerId: string;
  /** Issuer held tertiary.attendance.qr.issue and was assigned to the offering. */
  issuerAuthorised: boolean;
  expiresAtIso: string;
}

export interface QrResponse {
  challengeId: string;
  tenantId: string;
  schoolId: string;
  sessionId: string;
  offeringId: string;
  learnerId: string;
  /** Principal resolved by NestJS from the authenticated session, not the payload. */
  authenticatedPrincipalId: string | null;
  responseNonce: string;
  receivedAtIso: string;
}

export interface QrLearnerContext {
  enrolledLearnerIds: readonly string[];
  usedNonces: readonly string[];
  /** Learners whose challenge was already answered once for this challenge id. */
  answeredLearnerIds: readonly string[];
  /** Learners with a lecturer correction for this session; never overwritten. */
  correctedLearnerIds: readonly string[];
  riskFlag: boolean;
}

export type QrVerdict =
  | {
      outcome: 'review';
      code: null;
      recordsPresence: false;
      correctionPreserved: boolean;
      risk: boolean;
    }
  | {
      outcome: 'rejected';
      code: ErrorCode;
      recordsPresence: false;
      reason: string;
    };

function rejected(reason: string): QrVerdict {
  return {
    outcome: 'rejected',
    code: ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
    recordsPresence: false,
    reason,
  };
}

export function qrResponseAdmissible(
  challenge: QrChallenge | null | undefined,
  response: QrResponse,
  ctx: QrLearnerContext,
): QrVerdict {
  if (!challenge || challenge.challengeId !== response.challengeId) {
    return rejected('challenge_unknown');
  }
  if (!challenge.issuerAuthorised) return rejected('issuer_unauthorised');
  if (
    challenge.tenantId !== response.tenantId ||
    challenge.schoolId !== response.schoolId ||
    challenge.sessionId !== response.sessionId ||
    challenge.offeringId !== response.offeringId
  ) {
    return rejected('scope_mismatch');
  }
  const expires = Date.parse(challenge.expiresAtIso);
  const received = Date.parse(response.receivedAtIso);
  if (Number.isNaN(expires) || Number.isNaN(received) || received > expires) {
    return rejected('expired');
  }
  if (
    !response.authenticatedPrincipalId ||
    response.authenticatedPrincipalId !== response.learnerId
  ) {
    return rejected('not_authenticated_learner');
  }
  if (!ctx.enrolledLearnerIds.includes(response.learnerId)) {
    return rejected('not_enrolled');
  }
  if (
    response.responseNonce.trim() === '' ||
    ctx.usedNonces.includes(response.responseNonce) ||
    ctx.answeredLearnerIds.includes(response.learnerId)
  ) {
    return rejected('replay');
  }
  return {
    outcome: 'review',
    code: null,
    recordsPresence: false,
    correctionPreserved: ctx.correctedLearnerIds.includes(response.learnerId),
    risk: ctx.riskFlag,
  };
}
