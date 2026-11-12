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

// ============================================================================
// FORUM AND TOPIC LISTS (feature 67, FR-001, US-67.1)
//
// Both reads are keyset-paged (at most 100 per page) and server-filtered: the
// server returns only the forums and published topics the caller's current
// audience may see, so the portal never filters for authority. A forum or
// topic the caller may not see is simply absent; a denied list answers one
// coded refusal with no existence leak. `viewer_capabilities` lists the exact
// feature-67 capability ids the server grants the caller for that object;
// a missing list grants nothing (deny by default).
// ============================================================================

/** Keyset cursor shared by the forum, topic and thread reads. */
export interface LmsKeysetCursor {
  after_created_at: string;
  after_id: string;
}

export const LMS_LIST_PAGE_SIZE = 25;
export const LMS_LIST_PAGE_MAX = 100;

/**
 * One forum the caller may see (GET /lms/forums; mirrors backend
 * LmsDiscussionForumItemDto). `course_id`, `course_title` and
 * `viewer_capabilities` are not returned by the backend yet (open questions
 * OQ-67-P7, OQ-67-P8): while absent, the course-scoped Module access section
 * has no course to offer and "New topic" stays hidden (deny by default).
 */
export interface LmsForumView {
  id: string;
  title: string;
  description: string | null;
  class_id: string;
  created_at: string;
  /** Legacy forum-level lock flag (read-only); thread locks are transitions. */
  forum_locked: boolean;
  course_id?: string | null;
  course_title?: string | null;
  viewer_capabilities?: string[];
}

export interface LmsForumPage {
  items: LmsForumView[];
  next_cursor: LmsKeysetCursor | null;
}

/**
 * One topic the caller may see (GET /lms/forums/:forumId/topics; mirrors
 * backend LmsDiscussionTopicItemDto). `published` is false only for the
 * caller's own draft; other drafts are never listed.
 */
export interface LmsTopicSummary {
  id: string;
  forum_id: string;
  author_id: string;
  created_at: string;
  /** Bounded plain-text opening of the topic body, made by the server. */
  excerpt: string;
  published: boolean;
  locked: boolean;
  version: number;
}

export interface LmsTopicPage {
  items: LmsTopicSummary[];
  next_cursor: LmsKeysetCursor | null;
}

function keysetParams(cursor: LmsKeysetCursor | null, limit: number): Record<string, string | number> {
  const params: Record<string, string | number> = {
    limit: Math.max(1, Math.min(limit, LMS_LIST_PAGE_MAX)),
  };
  if (cursor) {
    params.after_created_at = cursor.after_created_at;
    params.after_id = cursor.after_id;
  }
  return params;
}

function normalisePage<T>(data: { items?: unknown; next_cursor?: LmsKeysetCursor | null } | undefined) {
  return {
    items: (Array.isArray(data?.items) ? data.items : []) as T[],
    next_cursor: data?.next_cursor ?? null,
  };
}

/** GET /lms/forums — one keyset page of the forums the caller may see. */
export async function fetchLmsForums(
  cursor: LmsKeysetCursor | null,
  limit: number = LMS_LIST_PAGE_SIZE,
): Promise<LmsForumPage> {
  const { data } = await backendApi.get<LmsForumPage>('/lms/forums', {
    params: keysetParams(cursor, limit),
  });
  return normalisePage<LmsForumView>(data);
}

/** GET /lms/forums/:forumId/topics — one keyset page of visible published topics. */
export async function fetchLmsForumTopics(
  forumId: string,
  cursor: LmsKeysetCursor | null,
  limit: number = LMS_LIST_PAGE_SIZE,
): Promise<LmsTopicPage> {
  const { data } = await backendApi.get<LmsTopicPage>(
    `/lms/forums/${encodeURIComponent(forumId)}/topics`,
    { params: keysetParams(cursor, limit) },
  );
  return normalisePage<LmsTopicSummary>(data);
}
