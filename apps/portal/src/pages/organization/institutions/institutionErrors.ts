/**
 * Maps a backend error to a screen state. Clients discriminate by `code`, never
 * by HTTP status alone (features/README.md cross-spec convention).
 */
export type InstitutionErrorState =
  | { kind: 'disabled' }
  | { kind: 'denied' }
  | { kind: 'incomplete'; missing: string[] }
  | { kind: 'conflict'; message: string }
  | { kind: 'invalid'; message: string }
  | { kind: 'error'; message: string };

interface ErrorBody {
  code?: string;
  message?: string | string[];
  details?: { missing?: string[] } | null;
}

interface ErrorLike {
  response?: {
    status?: number;
    data?: ErrorBody & { error?: ErrorBody };
  };
}

/** The shared transport asks for the factor; this is the cancelled ceremony. */
export const STEP_UP_MESSAGE =
  'Your second factor was not confirmed. Nothing was changed.';
export const SELF_APPROVAL_MESSAGE =
  'Another person must publish this draft: you saved it.';

export function institutionErrorState(error: unknown): InstitutionErrorState {
  const res = (error as ErrorLike)?.response;
  // The server's envelope is { error: { code } }; older shapes are flat.
  const body = res?.data?.error ?? res?.data;
  const code = body?.code;
  const raw = body?.message;
  const message = Array.isArray(raw) ? raw.join('; ') : (raw ?? 'Something went wrong. Try again.');
  switch (code) {
    // Refused before any write, so the same action is safe to repeat.
    case 'SECURITY.STEP_UP.REQUIRED':
      return { kind: 'error', message: STEP_UP_MESSAGE };
    case 'RELEASE.OPERATION.DISABLED':
    case 'RELEASE_AUTHORITY_UNAVAILABLE':
      return { kind: 'disabled' };
    case 'INSTITUTION.POLICY.INCOMPLETE':
      return { kind: 'incomplete', missing: body?.details?.missing ?? [] };
    case 'INSTITUTION.LEAF_TYPE.INVALID':
      return { kind: 'invalid', message };
    case 'SECURITY.VERSION.SELF_APPROVAL':
      return { kind: 'invalid', message: SELF_APPROVAL_MESSAGE };
    case 'INSTITUTION.VERSION.CONFLICT':
    case 'INSTITUTION.POLICY.WINDOW_OVERLAP':
    case 'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST':
      return { kind: 'conflict', message };
    default:
      break;
  }
  if (res?.status === 403) return { kind: 'denied' };
  return { kind: 'error', message };
}

/** Plain-language names for missing policy elements and fields. */
export const POLICY_FIELD_LABELS: Record<string, string> = {
  age: 'Age policy',
  'age.age_of_majority_years': 'Age of majority',
  guardian: 'Guardian policy',
  'guardian.minor_requires_guardian': 'Whether minors need a guardian',
  'guardian.adult_guardian_access': 'Guardian access for adult learners',
  calendar: 'Calendar policy',
  'calendar.calendar_ref': 'Calendar',
  'calendar.timezone': 'Time zone',
  grading: 'Grading policy',
  'grading.grading_scheme_ref': 'Grading scheme',
  attendance: 'Attendance policy',
  'attendance.attendance_mode': 'Attendance mode',
  'attendance.notify_guardian_of_minor_absence': 'Guardian absence notice for minors',
};
