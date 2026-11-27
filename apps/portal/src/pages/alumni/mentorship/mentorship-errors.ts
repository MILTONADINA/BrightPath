// Feature 45 mentorship error discrimination. Clients discriminate by the
// registered `code` (features/README.md item 3), never by HTTP status alone,
// and never render raw server text.

export type MentorshipErrorKind =
  | 'release-disabled'
  | 'network'
  | 'stale-version'
  | 'safeguarding-block'
  | 'ineligible'
  | 'self-review'
  | 'not-found'
  | 'inactive'
  | 'capability'
  | 'validation'
  | 'rate-limited'
  | 'unknown';

export interface MentorshipError {
  kind: MentorshipErrorKind;
  code: string | null;
}

// Codes registered in backend/src/common/errors/error-codes.ts, plus the
// current ReleaseAdmissionGuard code (503 RELEASE_AUTHORITY_UNAVAILABLE) and
// its decided target spelling (O-53-4).
const CODE_KIND: Record<string, MentorshipErrorKind> = {
  'RELEASE.OPERATION.DISABLED': 'release-disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'release-disabled',
  RELEASE_AUTHORITY_UNAVAILABLE: 'release-disabled',
  'MENTORSHIP.VERSION_CONFLICT': 'stale-version',
  'MENTORSHIP.SAFEGUARDING_BLOCK': 'safeguarding-block',
  'MENTORSHIP.LEARNER_INELIGIBLE': 'ineligible',
  'MENTORSHIP.PURPOSE_GRANT_MISSING': 'ineligible',
  'MENTORSHIP.SELF_REVIEW': 'self-review',
  'MENTORSHIP.NOT_FOUND': 'not-found',
  'MENTORSHIP.RELATIONSHIP_INACTIVE': 'inactive',
  'ALUMNI.CAPABILITY.NOT_GRANTED': 'capability',
};

function readCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope === 'object' && envelope !== null) {
    const nested = (envelope as { code?: unknown }).code;
    if (typeof nested === 'string') return nested;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

/** Classify an axios-style error. No response at all is a lost response. */
export function classifyMentorshipError(error: unknown): MentorshipError {
  const response =
    typeof error === 'object' && error !== null
      ? (error as { response?: { status?: number; data?: unknown } }).response
      : undefined;
  if (!response) return { kind: 'network', code: null };
  const code = readCode(response.data);
  if (code && CODE_KIND[code]) return { kind: CODE_KIND[code], code };
  if (response.status === 400) return { kind: 'validation', code };
  if (response.status === 429) return { kind: 'rate-limited', code };
  return { kind: 'unknown', code };
}

/** Plain-language text per kind. Status is always conveyed as text. */
export const MENTORSHIP_ERROR_TEXT: Record<MentorshipErrorKind, string> = {
  'release-disabled': 'Mentorship is not available in this release.',
  network:
    'We could not reach BrightPath. Nothing has been confirmed. Check your connection and try again.',
  'stale-version':
    'This record changed while you were working on it. We have reloaded the latest version; please review it again.',
  'safeguarding-block':
    'This proposal cannot be approved: conflict, suitability, disclosure and consent must all pass. A flagged conflict blocks the match.',
  ineligible: 'The learner or mentor is not eligible for mentorship under the current rules.',
  'self-review':
    'You are a participant in this proposal, so you cannot review it. Another reviewer must make this decision.',
  'not-found': 'This mentorship record was not found, or you are not allowed to act on it.',
  inactive: 'This relationship is no longer active, so this action is not available.',
  capability: 'You do not have permission for this mentorship action.',
  validation: 'Some details were not accepted. Check the form and try again.',
  'rate-limited': 'Too many requests. Wait a moment, then try again.',
  unknown: 'Something went wrong and the action could not be confirmed. Try again later.',
};
