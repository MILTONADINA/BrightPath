/**
 * Feature 43 portal error discrimination. Clients discriminate by the
 * envelope `code` ({ error: { code } }), never by HTTP status
 * (features/feature-43-work-and-leave.md, cross-spec API conventions).
 * A request with no response at all is "offline": nothing was saved and the
 * same intent may be retried.
 */

export type WorkLeaveErrorKind =
  | 'disabled'
  | 'denied'
  | 'separationOfDuties'
  | 'conflictOfInterest'
  | 'stale'
  | 'reviewRequired'
  | 'criteriaStale'
  | 'purposeMismatch'
  | 'decisionExists'
  | 'invalid'
  | 'effectForbidden'
  | 'notFound'
  | 'rateLimited'
  | 'offline'
  | 'unknown';

export interface WorkLeaveError {
  kind: WorkLeaveErrorKind;
  code: string | null;
}

/** The single registered disabled-operation responses (today and target, O-53-4). */
export const DISABLED_OPERATION_CODES: readonly string[] = [
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
];

const CODE_KIND: Record<string, WorkLeaveErrorKind> = {
  'WORK_LEAVE.CAPABILITY.NOT_GRANTED': 'denied',
  FORBIDDEN: 'denied',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': 'denied',
  UNAUTHORIZED: 'denied',
  'WORK_LEAVE.SEPARATION_OF_DUTIES': 'separationOfDuties',
  'WORK_LEAVE.CONFLICT_OF_INTEREST': 'conflictOfInterest',
  'WORK_LEAVE.VERSION.STALE': 'stale',
  'WORK_LEAVE.REVIEW.REQUIRED': 'reviewRequired',
  'WORK_LEAVE.CRITERIA.STALE': 'criteriaStale',
  'WORK_LEAVE.PURPOSE.MISMATCH': 'purposeMismatch',
  'WORK_LEAVE.DECISION.EXISTS': 'decisionExists',
  'WORK_LEAVE.DECISION.INVALID': 'invalid',
  VALIDATION_ERROR: 'invalid',
  BAD_REQUEST: 'invalid',
  'WORK_LEAVE.EFFECT.FORBIDDEN': 'effectForbidden',
  'WORK_LEAVE.NOT_FOUND': 'notFound',
  NOT_FOUND: 'notFound',
  TOO_MANY_REQUESTS: 'rateLimited',
};

function envelopeCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) {
    const code = (nested as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

/** Classify any thrown value from a feature-43 call. */
export function classifyWorkLeaveError(error: unknown): WorkLeaveError {
  const response =
    typeof error === 'object' && error !== null
      ? (error as { response?: { data?: unknown } }).response
      : undefined;
  if (!response) return { kind: 'offline', code: null };
  const code = envelopeCode(response.data);
  if (!code) return { kind: 'unknown', code: null };
  if (DISABLED_OPERATION_CODES.includes(code)) return { kind: 'disabled', code };
  return { kind: CODE_KIND[code] ?? 'unknown', code };
}

/** Kinds that replace the whole screen with a denied state. */
export function isDeniedKind(kind: WorkLeaveErrorKind): boolean {
  return kind === 'disabled' || kind === 'denied';
}

/** Plain-language message for an inline error. Never includes raw server text. */
export function workLeaveErrorMessage(error: WorkLeaveError, subject: 'timesheet' | 'assessment'): string {
  switch (error.kind) {
    case 'disabled':
      return `This ${subject} operation is not available in this release.`;
    case 'denied':
      return `You do not have permission for this ${subject} action here.`;
    case 'separationOfDuties':
      return subject === 'timesheet'
        ? 'You cannot approve or correct your own timesheet. Another approver must decide.'
        : 'You cannot assess yourself. Another assessor must record this assessment.';
    case 'conflictOfInterest':
      return `A conflict of interest blocks you from this ${subject}. Another person is required.`;
    case 'stale':
      return `This ${subject} changed since you opened it. Refresh to review the current version before deciding.`;
    case 'reviewRequired':
      return 'Every disputed, unresolved or leave-overlap entry must be reviewed before approval.';
    case 'criteriaStale':
      return 'The criteria are not the current published version, or the evidence or criterion is not permitted by them.';
    case 'purposeMismatch':
      return 'The assessment purpose does not match the purpose of the criteria.';
    case 'decisionExists':
      return 'This has already been submitted for this version.';
    case 'invalid':
      return 'Some details are not valid. Check the dates and fields and try again.';
    case 'effectForbidden':
      return 'An assessment cannot carry a pay, promotion, discipline or employment effect.';
    case 'notFound':
      return `No ${subject} was found in your scope.`;
    case 'rateLimited':
      return 'Too many attempts. Wait a moment and try again.';
    case 'offline':
      return 'No answer was received. Nothing is saved on this device. Retry when you are connected; a retry is never applied twice.';
    default:
      return 'Something went wrong. Nothing was changed. Try again.';
  }
}
