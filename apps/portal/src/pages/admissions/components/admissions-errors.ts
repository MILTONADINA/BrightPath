/**
 * Admissions error classification. Clients discriminate by the envelope `code`
 * (`{ error: { code } }`), never by HTTP status alone (feature 04, cross-spec
 * convention 3). The only status-based rule is "no response at all", which is
 * ambiguous: the request may or may not have committed, so the same intent is
 * retried and never a new one.
 */
import { ADMISSIONS_MESSAGES, type AdmissionsMessageKey } from './admissions-messages';

export type AdmissionsErrorKind =
  | 'denied' // release profile disabled, no capability, or out of scope
  | 'ambiguous' // lost response: retry with the same intent
  | 'stale' // the base the user read is no longer current
  | 'refused' // a definitive domain refusal
  | 'failed'; // anything else

export interface AdmissionsErrorInfo {
  kind: AdmissionsErrorKind;
  code: string | null;
  message: string;
}

/** Codes that render the denied state (the operation is not available to this user). */
export const ADMISSIONS_DENIED_CODES: readonly string[] = [
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'FORBIDDEN',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED',
  'NOT_FOUND',
];

const STALE: Record<string, AdmissionsMessageKey> = {
  'ADMISSIONS.DECISION.STALE_EVIDENCE': 'staleEvidence',
  STALE_EVIDENCE: 'staleEvidence',
  STALE_CAPACITY: 'staleCapacity',
  'ADMISSIONS.DECISION.STALE_CAPACITY': 'staleCapacity',
  'ADMISSIONS.OFFER.STALE_BASE': 'staleBase',
  'ADMISSIONS.CORRECTION.STALE_BASE': 'staleBase',
  'ADMISSIONS.OFFER.NOT_CURRENT': 'staleBase',
  'ADMISSIONS.APPLICATION.STATE_CONFLICT': 'staleBase',
  'ADMISSIONS.CORRECTION.DEPENDENT_OFFER_ACTIVE': 'staleBase',
  'ADMISSIONS.LEAD.STATE_CONFLICT': 'leadStateConflict',
};

const REFUSED: Record<string, AdmissionsMessageKey> = {
  'ADMISSIONS.REVIEW.CONFLICT_DECLARED': 'conflictDeclared',
  'ADMISSIONS.APPEAL.REVIEWER_CONFLICTED': 'reviewerConflicted',
  'ADMISSIONS.CAPACITY.EXHAUSTED': 'capacityExhausted',
  'ADMISSIONS.CAPACITY.NOT_CONFIGURED': 'capacityNotConfigured',
  'ADMISSIONS.LEAD.OPTED_OUT': 'optedOut',
  'ADMISSIONS.LEAD.WRONG_RECIPIENT': 'wrongRecipient',
  'ADMISSIONS.LEAD.OWNER_INVALID': 'ownerInvalid',
  'ADMISSIONS.LEAD.NOT_APPROVED': 'leadNotApproved',
  'ADMISSIONS.WITHDRAWAL.ACCEPTED_ENROLMENT': 'staleBase',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'intentReused',
};

interface ErrorLike {
  response?: { status?: number; data?: unknown };
  code?: string;
}

function envelopeCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const error = (data as { error?: unknown }).error;
  if (typeof error === 'object' && error !== null) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

export function classifyAdmissionsError(error: unknown): AdmissionsErrorInfo {
  const e = (typeof error === 'object' && error !== null ? error : {}) as ErrorLike;
  if (!e.response) {
    return { kind: 'ambiguous', code: null, message: ADMISSIONS_MESSAGES.notConfirmed };
  }
  const code = envelopeCode(e.response.data);
  if (code && ADMISSIONS_DENIED_CODES.includes(code)) {
    return { kind: 'denied', code, message: ADMISSIONS_MESSAGES.denied };
  }
  if (code && STALE[code]) {
    return { kind: 'stale', code, message: ADMISSIONS_MESSAGES[STALE[code]] };
  }
  if (code && REFUSED[code]) {
    return { kind: 'refused', code, message: ADMISSIONS_MESSAGES[REFUSED[code]] };
  }
  if (code === null && (e.response.status === 403 || e.response.status === 404)) {
    // No envelope at all (e.g. a proxy): treat as not available, never as success.
    return { kind: 'denied', code: null, message: ADMISSIONS_MESSAGES.denied };
  }
  return { kind: 'failed', code, message: ADMISSIONS_MESSAGES.genericFailure };
}

/** True for refusals whose meaning depends on the respondent's authority. */
export function isAuthorityRefusal(info: AdmissionsErrorInfo): boolean {
  return (
    info.kind === 'denied' &&
    (info.code === 'FORBIDDEN' || info.code === 'OPERATION.NOT_PERMITTED')
  );
}
