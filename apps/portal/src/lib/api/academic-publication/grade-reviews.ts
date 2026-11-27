/**
 * Feature 01 (BPA-ACADEMIC-PUBLICATION) grade moderation and approval client
 * (FR-007, FR-008, FR-014; US-01.7, US-01.8).
 *
 * Every call goes to the NestJS backend through `backendApi`; nothing here
 * talks to Supabase. Mutations send the `Idempotency-Key` header AND the same
 * value as the body `intent_id`, and a retry of the same payload reuses the
 * same intent so a timeout can never create a second decision (FR-017).
 *
 * Staff only (FR-014, O-01-2): no function here addresses a learner or
 * guardian audience, and no function publishes.
 */
import { isAxiosError } from 'axios';
import { backendApi } from '../backendApi';
import { retryOnceWhenThrottled } from '../throttle-retry';

const BASE = '/academic-publication/grades';

export const MODERATION_OUTCOMES = ['CONFIRMED', 'REVISION_REQUESTED'] as const;
export type ModerationOutcome = (typeof MODERATION_OUTCOMES)[number];
export const APPROVAL_DECISIONS = ['APPROVE', 'REJECT'] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

export type GradeVersionState =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'RETURNED'
  | 'MODERATED'
  | 'APPROVED'
  | 'REJECTED'
  | 'PUBLISHED'
  | 'WITHDRAWN';

/** Mirrors backend `GradeVersionView` (decimals are strings). */
export interface GradeVersionView {
  id: string;
  assessment_id: string;
  learner_id: string;
  version: number;
  state: GradeVersionState | string;
  source: string;
  value: string | null;
  value_status: 'NOT_ENTERED' | 'ENTERED';
  max_value: string;
  base_version: number | null;
  supersedes_version_id: string | null;
  correction_of_version_id: string | null;
  appeal_id: string | null;
  reason: string | null;
  acted_by: string;
  acted_at: string;
}

/** One recorded moderation or approval decision with reviewer provenance. */
export interface GradeReviewRecord {
  id: string;
  kind: 'MODERATION' | 'APPROVAL';
  outcome: string;
  reviewer_id: string;
  reviewer_name: string | null;
  note: string | null;
  conflict_declared: boolean;
  base_version: number;
  result_version_id: string | null;
  decided_at: string;
}

export interface GradeReviewQueueItem {
  learner_name: string | null;
  version: GradeVersionView;
  /** Server-derived: the caller prepared this grade through ANY held role. */
  actor_is_preparer: boolean;
  reviews: GradeReviewRecord[];
}

/** The school's signed assessment policy, or `null` when none is signed. */
export interface GradeReviewPolicy {
  id: string;
  version: number;
  moderation_required: boolean;
}

export interface GradeReviewQueuePage {
  policy: GradeReviewPolicy | null;
  items: GradeReviewQueueItem[];
  pagination: 'LIVE_KEYSET';
  next_cursor: string | null;
}

export interface ModerateGradeInput {
  outcome: ModerationOutcome;
  conflict_declared: boolean;
  note?: string;
}

export interface DecideGradeInput {
  decision: ApprovalDecision;
  reason: string;
  conflict_declared: boolean;
}

/** Typed refusal carrying the server's stable `code` (never the HTTP status). */
export class GradeReviewError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'GradeReviewError';
  }
}

export const GRADE_REVIEW_CODES = {
  STALE_BASE: 'GRADE.VERSION.STALE_BASE',
  CONCURRENT_CHANGE: 'GRADE.VERSION.CONCURRENT_CHANGE',
  INVALID_TRANSITION: 'GRADE.VERSION.INVALID_TRANSITION',
  DUPLICATE: 'GRADE.REVIEW.DUPLICATE',
  CONFLICT: 'GRADE.REVIEW.CONFLICT',
  SELF_APPROVAL: 'GRADE.APPROVAL.SELF_FORBIDDEN',
  STAGE_DISABLED: 'GRADE.STAGE.DISABLED',
  POLICY_NOT_SIGNED: 'ACADEMIC.POLICY.NOT_SIGNED',
  NOT_GRANTED: 'ACADEMIC.CAPABILITY.NOT_GRANTED',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  INTENT_REUSED: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  NETWORK: 'CLIENT.NETWORK.UNAVAILABLE',
} as const;

export function toGradeReviewError(error: unknown): GradeReviewError {
  if (error instanceof GradeReviewError) return error;
  if (isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const envelope = error.response?.data as
      | { error?: { code?: unknown; message?: unknown } }
      | undefined;
    const code = envelope?.error?.code;
    const message = envelope?.error?.message;
    if (typeof code === 'string' && code.length > 0) {
      return new GradeReviewError(
        code,
        typeof message === 'string' ? message : code,
        status,
      );
    }
    if (!error.response) {
      return new GradeReviewError(
        GRADE_REVIEW_CODES.NETWORK,
        'The server could not be reached; the outcome is unknown until you retry.',
        null,
      );
    }
    return new GradeReviewError(`HTTP.${status}`, error.message, status);
  }
  const text = error instanceof Error ? error.message : 'Unknown error';
  return new GradeReviewError('CLIENT.UNKNOWN', text, null);
}

/**
 * Stable intent per (version, action, payload). A retry of the identical
 * payload reuses the intent (one effect); a changed payload is a new intent.
 * The entry is dropped once the server returns a definite answer.
 */
const intents = new Map<string, string>();

function newIntentId(): string {
  return globalThis.crypto.randomUUID();
}

export function intentKey(
  versionId: string,
  action: 'moderation' | 'decision',
  payload: object,
): string {
  const sorted = Object.keys(payload)
    .sort()
    .map((k) => [k, (payload as Record<string, unknown>)[k]]);
  return `${versionId}|${action}|${JSON.stringify(sorted)}`;
}

export function intentFor(key: string): string {
  let id = intents.get(key);
  if (!id) {
    id = newIntentId();
    intents.set(key, id);
  }
  return id;
}

export function settleIntent(key: string): void {
  intents.delete(key);
}

async function postReview<T extends object>(
  versionId: string,
  action: 'moderation' | 'decision',
  payload: T,
): Promise<GradeVersionView> {
  const key = intentKey(versionId, action, payload);
  const intentId = intentFor(key);
  try {
    // A short-window 429 is refused before any effect, and the retry carries the
    // same intent and Idempotency-Key, so one retry can never record a second decision.
    const { data } = await retryOnceWhenThrottled(() =>
      backendApi.post<GradeVersionView>(
        `${BASE}/${encodeURIComponent(versionId)}/${action}`,
        { ...payload, intent_id: intentId },
        { headers: { 'Idempotency-Key': intentId } },
      ),
    );
    settleIntent(key);
    return data;
  } catch (error: unknown) {
    const typed = toGradeReviewError(error);
    // Keep the intent only when the outcome is unknown (network / 5xx) so the
    // retry collapses onto the original effect; a typed refusal is definite.
    const unknownOutcome =
      typed.code === GRADE_REVIEW_CODES.NETWORK ||
      (typed.status !== null && typed.status >= 500);
    if (!unknownOutcome) settleIntent(key);
    throw typed;
  }
}

/** POST /academic-publication/grades/:versionId/moderation (BP-GRADE-MODERATE-001). */
export function moderateGradeVersion(
  versionId: string,
  input: ModerateGradeInput,
): Promise<GradeVersionView> {
  const note = input.note?.trim();
  return postReview(versionId, 'moderation', {
    outcome: input.outcome,
    conflict_declared: input.conflict_declared,
    ...(note ? { note } : {}),
  });
}

/** POST /academic-publication/grades/:versionId/decision (BP-GRADE-APPROVE-001). */
export function decideGradeVersion(
  versionId: string,
  input: DecideGradeInput,
): Promise<GradeVersionView> {
  return postReview(versionId, 'decision', {
    decision: input.decision,
    reason: input.reason.trim(),
    conflict_declared: input.conflict_declared,
  });
}

/**
 * GET /academic-publication/grades/review-queue (backend
 * GradeReviewQueueService; capability GRADE_REVIEW_QUEUE_READ, ungranted until
 * OWNER-GRANT-001). Keyset page, at most 100 rows. Any failure is surfaced as a
 * typed error and the panel then offers no review action (deny by default).
 */
export async function fetchGradeReviewQueue(
  assessmentId: string,
  cursor?: string | null,
  limit = 25,
): Promise<GradeReviewQueuePage> {
  try {
    // A read is safe to repeat: a short-window 429 after a quick run of
    // decisions is retried once after the stated seconds instead of emptying the queue.
    const { data } = await retryOnceWhenThrottled(() =>
      backendApi.get<GradeReviewQueuePage>(`${BASE}/review-queue`, {
        params: {
          assessment_id: assessmentId,
          limit: Math.min(Math.max(limit, 1), 100),
          ...(cursor ? { cursor } : {}),
        },
      }),
    );
    return data;
  } catch (error: unknown) {
    throw toGradeReviewError(error);
  }
}
