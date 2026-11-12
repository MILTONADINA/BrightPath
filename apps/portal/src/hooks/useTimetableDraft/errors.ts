/**
 * Error handling for the timetable draft/publish operations.
 *
 * Clients discriminate by the registered `code` in the `{ error: { code, message,
 * details } }` envelope, never by HTTP status alone. Copy says what happened and what
 * to do next, never internal ids (UX Content rules, feature 89).
 */
import type { TimetableValidationIssue } from './types';

export type TimetableDraftOperation = 'create' | 'load' | 'save' | 'validate' | 'publish';

/**
 * The registered release-admission answers (feature 53 O-53-4 / DC-5): an operation
 * the active profile does not admit (`404 RELEASE.OPERATION.DISABLED`), the release
 * authority itself unavailable (`503 RELEASE.AUTHORITY.UNAVAILABLE`), and the legacy
 * blanket containment code (`503 RELEASE_AUTHORITY_UNAVAILABLE`). The guard answers
 * before any handler or idempotency claim runs, so nothing was recorded.
 */
export const TIMETABLE_RELEASE_UNAVAILABLE_CODES: ReadonlySet<string> = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

/** Discriminates by registered code only, never by HTTP status. */
export function isTimetableReleaseUnavailableCode(code: string | null | undefined): boolean {
  return typeof code === 'string' && TIMETABLE_RELEASE_UNAVAILABLE_CODES.has(code);
}

export const TIMETABLE_RELEASE_UNAVAILABLE_TITLE = 'Not available in this release';
export const TIMETABLE_RELEASE_UNAVAILABLE_COPY =
  'Timetable drafting and publishing are not available in this release for your school. Nothing was changed, and the current timetable is unchanged.';

export class TimetableDraftApiError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    readonly status: number | null,
    readonly details: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = 'TimetableDraftApiError';
  }

  /**
   * True when the outcome is unknown (no response, timeout, 5xx, 429), so a retry
   * of the same logical operation must reuse its intent_id. A definitive 4xx ends
   * the logical operation.
   */
  get outcomeUnknown(): boolean {
    return this.status === null || this.status >= 500 || this.status === 429;
  }

  /** The operation is not admitted by the active release (neutral state, not an error). */
  get releaseUnavailable(): boolean {
    return isTimetableReleaseUnavailableCode(this.code);
  }

  /** The validation list carried by TIMETABLE.VALIDATION_FAILED, if any. */
  get validationErrors(): TimetableValidationIssue[] {
    const list = this.details?.errors;
    return Array.isArray(list) ? (list as TimetableValidationIssue[]) : [];
  }

  /** Stale revision or changed policy: the editor must reload before going on. */
  get isConflict(): boolean {
    return (
      this.code === 'TIMETABLE.VERSION_CONFLICT' ||
      this.code === 'TIMETABLE.NOT_A_DRAFT' ||
      this.code === 'TIMETABLE.POLICY_STALE'
    );
  }
}

interface AxiosLike {
  response?: { status?: number; data?: unknown };
  message?: string;
}

/** Normalise an axios (or other) failure into a TimetableDraftApiError. */
export function toTimetableDraftError(error: unknown): TimetableDraftApiError {
  if (error instanceof TimetableDraftApiError) return error;
  const response = (error as AxiosLike | null)?.response;
  if (!response || typeof response.status !== 'number') {
    return new TimetableDraftApiError('No response from the server', null, null, null);
  }
  const data = response.data as { error?: unknown; code?: unknown; message?: unknown } | undefined;
  const envelope = (typeof data?.error === 'object' && data.error !== null ? data.error : data) as
    | { code?: unknown; message?: unknown; details?: unknown }
    | undefined;
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const message = typeof envelope?.message === 'string' ? envelope.message : 'Request failed';
  const details =
    typeof envelope?.details === 'object' && envelope.details !== null
      ? (envelope.details as Record<string, unknown>)
      : null;
  return new TimetableDraftApiError(message, code, response.status, details);
}

const RESOURCE_WORDS: Record<string, string> = {
  room: 'room',
  staff: 'teacher',
  cohort: 'class or cohort',
  resource: 'resource',
};

const ACTION: Record<TimetableDraftOperation, string> = {
  create: 'create timetable drafts',
  load: 'open timetable drafts',
  save: 'edit timetable drafts',
  validate: 'validate timetable drafts',
  publish: 'publish timetables',
};

/** Plain-language copy for a failure, mapped from the registered error code. */
export function describeTimetableDraftError(
  error: TimetableDraftApiError,
  operation: TimetableDraftOperation,
): string {
  switch (error.code) {
    case 'TIMETABLE.CAPABILITY_DENIED':
      return `You do not have permission to ${ACTION[operation]} for this school. Ask your administrator if you need it.`;
    case 'TIMETABLE.POLICY_NOT_CONFIGURED':
      return 'No timetable policy is configured for this school yet. An administrator must set one before drafts can be created.';
    case 'TIMETABLE.POLICY_STALE':
      return 'The scheduling policy changed after this draft was prepared. Reload the draft and validate it again.';
    case 'TIMETABLE.VERSION_CONFLICT':
      return 'This draft changed since you loaded it (someone else may have edited it). Reload and review before going on.';
    case 'TIMETABLE.NOT_A_DRAFT':
      return 'This version is no longer an editable draft. It may already have been published. Reload to see its state.';
    case 'TIMETABLE.VERSION_NOT_FOUND':
      return 'This draft could not be found. It may belong to another school or have been removed.';
    case 'TIMETABLE.SLOT_LIMIT':
      return 'This draft has more slots than the school policy allows. Remove some slots and save again.';
    case 'TIMETABLE.VALIDATION_FAILED':
      return 'The draft has validation errors. Nothing was published; the current timetable is unchanged. Fix the errors listed below.';
    case 'TIMETABLE.RESOURCE_CONFLICT': {
      const kind = RESOURCE_WORDS[String(error.details?.resource_kind ?? '')] ?? 'room, teacher or class';
      return `A ${kind} in this draft is already booked at an overlapping time by another published timetable. Nothing was published. Validate again to see which slot.`;
    }
    case 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST':
      return 'This request was already used for a different change. Reload the draft and try again.';
    case 'RELEASE_AUTHORITY_UNAVAILABLE':
    case 'RELEASE.AUTHORITY.UNAVAILABLE':
    case 'RELEASE.OPERATION.DISABLED':
      return TIMETABLE_RELEASE_UNAVAILABLE_COPY;
    default:
      if (error.outcomeUnknown) {
        return operation === 'publish'
          ? 'We could not confirm whether the timetable was published. Retry: the same request is reused, so it will not publish twice.'
          : 'The server could not be reached. Check your connection and try again.';
      }
      return 'Something went wrong. Try again, and contact support if it keeps happening.';
  }
}
