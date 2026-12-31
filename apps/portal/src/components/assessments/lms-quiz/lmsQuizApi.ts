import { backendApi } from '@/lib/backend-api';
import type {
  LmsPublishReason,
  LmsQuizPage,
  LmsQuizPublication,
  LmsQuizPublishInput,
} from './lmsQuizTypes';

/**
 * Feature 70 US-70.1: the only portal transport for quiz publication. Calls the NestJS API
 * through backendApi (no Supabase, no direct fetch). Errors are discriminated by the envelope
 * `code`, never by HTTP status.
 */

export const LMS_QUIZ_DEFAULT_LIMIT = 25;
export const LMS_QUIZ_MAX_LIMIT = 100;

/** Codes that mean "this operation is not available to you" and must hide the section. */
export const LMS_DENIAL_CODES: ReadonlySet<string> = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'NOT_FOUND',
  'FORBIDDEN',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED',
  'UNAUTHORIZED',
]);

export const LMS_NOT_PUBLISHABLE_CODE = 'LMS.QUIZ.NOT_PUBLISHABLE';
export const LMS_STALE_BASE_CODE = 'STALE_BASE_VERSION';

export type LmsQuizErrorKind = 'denied' | 'not_publishable' | 'stale' | 'indeterminate' | 'other';

export class LmsQuizApiError extends Error {
  constructor(
    readonly kind: LmsQuizErrorKind,
    readonly code: string | null,
    readonly reasons: LmsPublishReason[] = [],
  ) {
    super(code ?? kind);
    this.name = 'LmsQuizApiError';
  }
}

interface ErrorEnvelope {
  code?: unknown;
  details?: { reasons?: unknown };
}

function readReasons(details: ErrorEnvelope['details']): LmsPublishReason[] {
  const raw = details?.reasons;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null)
    .filter((r) => typeof r.class === 'string' && typeof r.detail === 'string')
    .map((r) => ({
      class: r.class as string,
      detail: r.detail as string,
      ...(typeof r.ref === 'string' ? { ref: r.ref } : {}),
    }));
}

/** Maps a transport failure to a typed error. No response at all is indeterminate. */
export function toLmsQuizError(error: unknown): LmsQuizApiError {
  if (error instanceof LmsQuizApiError) return error;
  const response = (error as { response?: { data?: unknown } } | null)?.response;
  if (!response) return new LmsQuizApiError('indeterminate', null);
  const envelope = (response.data as { error?: ErrorEnvelope } | undefined)?.error;
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  if (code === null) return new LmsQuizApiError('other', null);
  if (LMS_DENIAL_CODES.has(code)) return new LmsQuizApiError('denied', code);
  if (code === LMS_NOT_PUBLISHABLE_CODE) {
    return new LmsQuizApiError('not_publishable', code, readReasons(envelope?.details));
  }
  if (code === LMS_STALE_BASE_CODE) return new LmsQuizApiError('stale', code);
  return new LmsQuizApiError('other', code);
}

function clampLimit(limit?: number): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) return LMS_QUIZ_DEFAULT_LIMIT;
  return Math.min(limit, LMS_QUIZ_MAX_LIMIT);
}

function isQuizPage(value: unknown): value is LmsQuizPage {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as LmsQuizPage).items) &&
    ((value as LmsQuizPage).next_cursor === null ||
      typeof (value as LmsQuizPage).next_cursor === 'string')
  );
}

/** GET /lms/quizzes. Only an affirmative, well-formed page counts as available. */
export async function fetchLmsQuizPage(
  organizationId: string,
  after?: string | null,
  limit?: number,
): Promise<LmsQuizPage> {
  try {
    const response = await backendApi.get('/lms/quizzes', {
      params: {
        organization_id: organizationId,
        limit: clampLimit(limit),
        ...(after ? { after } : {}),
      },
    });
    // backendApi already unwraps the {success, data} envelope.
    const page: unknown = response.data;
    if (!isQuizPage(page)) throw new LmsQuizApiError('other', null);
    return page;
  } catch (error) {
    throw toLmsQuizError(error);
  }
}

/** A new intent per distinct request; reused only to retry an indeterminate outcome. */
export function newLmsIntentId(): string {
  return crypto.randomUUID();
}

/** POST /lms/quizzes/:id/publish with Idempotency-Key = intent_id (compare-and-set on base). */
export async function publishLmsQuiz(input: LmsQuizPublishInput): Promise<LmsQuizPublication> {
  try {
    const response = await backendApi.post(
      `/lms/quizzes/${encodeURIComponent(input.quizId)}/publish`,
      {
        organization_id: input.organizationId,
        intent_id: input.intentId,
        base_version: input.baseVersion,
        window_opens_local: input.windowOpensLocal,
        window_closes_local: input.windowClosesLocal,
        timezone: input.timezone,
        calendar_version_id: input.calendarVersionId,
      },
      // The publish dialog opens the step-up itself and sends this intent again.
      { headers: { 'Idempotency-Key': input.intentId }, ownSecondFactorStep: true },
    );
    const publication: unknown = response.data;
    if (typeof publication !== 'object' || publication === null) {
      throw new LmsQuizApiError('indeterminate', null);
    }
    return publication as LmsQuizPublication;
  } catch (error) {
    throw toLmsQuizError(error);
  }
}
