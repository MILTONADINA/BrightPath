/**
 * LMS API - topic draft and publication (feature 67, FR-001, US-67.1).
 *
 * Both calls go to the NestJS backend only. Each mutation carries the
 * `Idempotency-Key` header and the same value as the body `intent_id`, so a
 * retry of one user action returns the recorded transition instead of a
 * second one. Publication is compare-and-set on `base_version` (the draft's
 * `result_version`). The audience is never sent: the server derives it from
 * current class/course relationships at publication.
 */

import { backendApi } from '../backendApi';

/** Mirrors backend `lmsTransitionView` (minimum disclosure: no reason, no evidence). */
export interface LmsTransitionView {
  transition_id: string;
  operation: string;
  object_kind: string;
  object_id: string;
  base_version: number;
  result_version: number;
  recorded_at: string;
}

/** Bound mirrored from backend `LMS_TOPIC_BODY_MAX`; the backend still enforces it. */
export const LMS_TOPIC_BODY_MAX = 20000;

/** Typed error codes the topic and unlocking screens discriminate on (never by HTTP status). */
export const LMS_ERROR_CODE = {
  NOT_FOUND: 'LMS.DISCUSSION.NOT_FOUND',
  AUDIENCE_DENIED: 'LMS.DISCUSSION.AUDIENCE_DENIED',
  TOPIC_NOT_DRAFT: 'LMS.DISCUSSION.TOPIC_NOT_DRAFT',
  INTENT_CONFLICT: 'LMS.DISCUSSION.INTENT_CONFLICT',
  CONTENT_REJECTED: 'LMS.DISCUSSION.CONTENT_REJECTED',
  STALE_VERSION: 'LMS.MODERATION.STALE_VERSION',
  INVALID_TARGET: 'LMS.MODERATION.INVALID_TARGET',
  PREREQUISITE_CYCLE: 'LMS.PREREQUISITE.CYCLE',
  PREREQUISITE_VERSION_CONFLICT: 'LMS.PREREQUISITE.VERSION_CONFLICT',
  PREREQUISITE_MODULE_INVALID: 'LMS.PREREQUISITE.MODULE_INVALID',
  FORBIDDEN: 'FORBIDDEN',
} as const;

/**
 * The registered disabled-operation and release-authority codes (today
 * `RELEASE_AUTHORITY_UNAVAILABLE`; target `RELEASE.OPERATION.DISABLED` and
 * `RELEASE.AUTHORITY.UNAVAILABLE`, decided O-53-4). Each renders unavailable.
 */
export const LMS_RELEASE_UNAVAILABLE_CODES: readonly string[] = [
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
];

export interface LmsApiError {
  status?: number;
  code?: string;
  details?: Record<string, unknown> | null;
}

/** Reads the canonical NestJS envelope `{ error: { code, details } }` from a failed call. */
export function readLmsApiError(error: unknown): LmsApiError {
  if (typeof error !== 'object' || error === null) return {};
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (!response) return {};
  const data = response.data;
  let envelope: unknown = null;
  if (typeof data === 'object' && data !== null) {
    envelope = (data as { error?: unknown }).error ?? data;
  }
  const code =
    typeof envelope === 'object' && envelope !== null &&
    typeof (envelope as { code?: unknown }).code === 'string'
      ? (envelope as { code: string }).code
      : undefined;
  const rawDetails =
    typeof envelope === 'object' && envelope !== null
      ? (envelope as { details?: unknown }).details
      : undefined;
  const details =
    typeof rawDetails === 'object' && rawDetails !== null
      ? (rawDetails as Record<string, unknown>)
      : null;
  return { status: response.status, code, details };
}

/** A fresh durable intent id for one user action. */
export function newLmsIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

export interface LmsTopicDraftInput {
  forumId: string;
  body: string;
  intentId: string;
}

/** POST /lms/forums/:forumId/topics — the draft is invisible to every reader. */
export async function draftLmsTopic(input: LmsTopicDraftInput): Promise<LmsTransitionView> {
  const { data } = await backendApi.post<LmsTransitionView>(
    `/lms/forums/${encodeURIComponent(input.forumId)}/topics`,
    { intent_id: input.intentId, body: input.body },
    intentHeaders(input.intentId),
  );
  return data;
}

export interface LmsTopicPublishInput {
  topicId: string;
  baseVersion: number;
  intentId: string;
}

/** POST /lms/topics/:id/publish — the server re-derives the audience at this moment. */
export async function publishLmsTopic(input: LmsTopicPublishInput): Promise<LmsTransitionView> {
  const { data } = await backendApi.post<LmsTransitionView>(
    `/lms/topics/${encodeURIComponent(input.topicId)}/publish`,
    { intent_id: input.intentId, base_version: input.baseVersion },
    intentHeaders(input.intentId),
  );
  return data;
}
