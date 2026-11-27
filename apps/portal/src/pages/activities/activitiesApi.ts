/**
 * Activities API (feature 03, API Requirements). Typed fetchers and mutations
 * over the canonical NestJS backend only (CLAUDE.md rule 3). Every mutation
 * sends an `Idempotency-Key` header plus a body `intent_id` that the caller
 * keeps stable across retries of one user intent (FR-009, INV-CONC-010).
 * Nothing here caches or queues a write: every operation is online-only
 * (feature 03, Security, Privacy & Offline).
 */
import { backendApi } from '@/lib/api/backendApi';

export const ACTIVITY_LIST_MAX = 100;
export const ACTIVITY_LIST_DEFAULT = 25;

/** Mirrors backend/src/activities/activities-operations.ts ACTIVITY_OPERATION_IDS. */
export type ActivityOperationId =
  | 'ACTIVITY_EVENT_SCHEDULE'
  | 'ACTIVITY_PARTICIPATION_RECORD'
  | 'ACTIVITY_PARTICIPATION_WITHDRAW'
  | 'ACTIVITY_RESULT_RECORD'
  | 'ACTIVITY_RESULT_CORRECT'
  | 'ACTIVITY_RECOGNITION_PUBLISH'
  | 'ACTIVITY_RECOGNITION_WITHDRAW'
  | 'ACTIVITY_MEDIA_PUBLISH'
  | 'ACTIVITY_MEDIA_WITHDRAW';

export type EnabledActivityOperations = ReadonlySet<ActivityOperationId>;

/**
 * INV-TRUTH-003 / spec line 205: a control that does not run an enabled
 * operation MUST NOT render. OPEN QUESTION (feature 03): the spec names no
 * client-readable source for the release profile's enabled operation set
 * (ADR-007 is proposed, FIRST_SCHOOL_PORTAL_V1 lists none of these
 * operations). Until that source exists the set is empty: deny by default.
 */
export const NO_ENABLED_ACTIVITY_OPERATIONS: EnabledActivityOperations = new Set();

export interface ActivityListPage<T> {
  data: T[];
  has_more: boolean;
  next_cursor: string | null;
}

export interface ActivityListQuery {
  limit?: number;
  cursor?: string | null;
  activity_id?: string;
  event_id?: string;
  participation_id?: string;
}

export interface ActivityEventRow {
  id: string;
  activity_id: string;
  current_version: number;
  status: 'scheduled' | 'cancelled' | string;
  starts_at: string;
  ends_at: string;
  location?: string | null;
}

export interface ParticipationRow {
  id: string;
  activity_id: string;
  learner_id: string;
  learner_display_name?: string | null;
  period_id: string;
  status: 'enrolled' | 'withdrawn' | string;
  effective_from?: string | null;
  effective_to?: string | null;
}

export type RecognitionState = 'WITHHELD' | 'PUBLISHED' | 'WITHDRAWN';

export interface ResultRow {
  id: string;
  participation_id: string;
  current_version: number;
  value: string;
  source_ref: string;
  recorded_at?: string | null;
  /** Absent means no recognition record exists: the result is private. */
  recognition_state?: RecognitionState | null;
}

function clampLimit(limit: number | undefined): number {
  const requested = limit ?? ACTIVITY_LIST_DEFAULT;
  return Math.min(Math.max(1, Math.trunc(requested)), ACTIVITY_LIST_MAX);
}

interface RawListResponse<T> {
  data: T[] | ActivityListPage<T>;
  meta?: { has_more?: boolean; next_cursor?: string | null };
}

/** Accepts both the enveloped `{ data, has_more, next_cursor }` body and a meta-carried cursor. */
export function normalizeListPage<T>(response: RawListResponse<T>): ActivityListPage<T> {
  const body = response.data;
  if (Array.isArray(body)) {
    return {
      data: body,
      has_more: response.meta?.has_more ?? false,
      next_cursor: response.meta?.next_cursor ?? null,
    };
  }
  return {
    data: Array.isArray(body?.data) ? body.data : [],
    has_more: body?.has_more ?? false,
    next_cursor: body?.next_cursor ?? null,
  };
}

async function fetchList<T>(path: string, query: ActivityListQuery): Promise<ActivityListPage<T>> {
  const response = await backendApi.get(path, {
    params: {
      limit: clampLimit(query.limit),
      cursor: query.cursor || undefined,
      activity_id: query.activity_id || undefined,
      event_id: query.event_id || undefined,
      participation_id: query.participation_id || undefined,
    },
  });
  return normalizeListPage<T>(response as unknown as RawListResponse<T>);
}

export const fetchActivityEvents = (query: ActivityListQuery) =>
  fetchList<ActivityEventRow>('/activities/events', query);

export const fetchParticipations = (query: ActivityListQuery) =>
  fetchList<ParticipationRow>('/activities/participations', query);

export const fetchResults = (query: ActivityListQuery) =>
  fetchList<ResultRow>('/activities/results', query);

/* ---------- typed errors ---------- */

export interface ActivityApiError {
  status: number | null;
  code: string | null;
  message: string | null;
}

export function readActivityError(error: unknown): ActivityApiError {
  const response = (error as { response?: { status?: number; data?: unknown } })?.response;
  const body = (response?.data ?? null) as
    | { error?: { code?: string; message?: string }; code?: string; message?: string }
    | null;
  return {
    status: typeof response?.status === 'number' ? response.status : null,
    code: body?.error?.code ?? body?.code ?? null,
    message: body?.error?.message ?? body?.message ?? null,
  };
}

/** 403 or 404 typed refusal: the caller lacks the capability or the resource is out of scope (INV-AUTHZ-025). */
export function isDeniedError(error: unknown): boolean {
  const { status } = readActivityError(error);
  return status === 403 || status === 404;
}

/** Clients discriminate by `code`, never by HTTP status (features/README.md convention). */
export function hasErrorCode(error: unknown, suffix: string): boolean {
  const { code } = readActivityError(error);
  return code !== null && (code === suffix || code.endsWith(`.${suffix}`));
}

/* ---------- mutations ---------- */

export function newIntentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `intent-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function post<T>(path: string, body: { intent_id: string }): Promise<T> {
  return backendApi
    .post<T>(path, body, { headers: { 'Idempotency-Key': body.intent_id } })
    .then((response) => response.data);
}

function put<T>(path: string, body: { intent_id: string }): Promise<T> {
  return backendApi
    .put<T>(path, body, { headers: { 'Idempotency-Key': body.intent_id } })
    .then((response) => response.data);
}

const seg = (id: string) => encodeURIComponent(id);

export interface ScheduleEventInput {
  intent_id: string;
  starts_at: string;
  ends_at: string;
  location?: string;
}

export const scheduleEvent = (activityId: string, body: ScheduleEventInput) =>
  post<ActivityEventRow>(`/activities/${seg(activityId)}/events`, body);

export const changeEvent = (eventId: string, body: ScheduleEventInput & { base_version: number }) =>
  put<ActivityEventRow>(`/activities/events/${seg(eventId)}`, body);

export const enrolParticipation = (
  activityId: string,
  body: { learner_id: string; period_id: string; intent_id: string },
) => post<ParticipationRow>(`/activities/${seg(activityId)}/participations`, body);

export const withdrawParticipation = (participationId: string, body: { intent_id: string }) =>
  post<ParticipationRow>(`/activities/participations/${seg(participationId)}/withdraw`, body);

export const recordResult = (
  eventId: string,
  body: { participation_id: string; value: string; source_ref: string; intent_id: string },
) => post<ResultRow>(`/activities/events/${seg(eventId)}/results`, body);

export const correctResult = (
  resultId: string,
  body: { base_version: number; value: string; source_ref: string; reason: string; intent_id: string },
) => post<ResultRow>(`/activities/results/${seg(resultId)}/corrections`, body);

export const publishRecognition = (resultId: string, body: { audience: string; intent_id: string }) =>
  post<{ recognition_id: string; state: RecognitionState }>(
    `/activities/results/${seg(resultId)}/recognitions`,
    body,
  );

export const withdrawRecognition = (recognitionId: string, body: { reason: string; intent_id: string }) =>
  post<{ recognition_id: string; state: RecognitionState }>(
    `/activities/recognitions/${seg(recognitionId)}/withdraw`,
    body,
  );

export interface MediaPublicationOutcome {
  media_publication_id: string;
  state: 'PUBLISHED' | 'WITHDRAWN' | string;
}

export const publishMedia = (body: {
  media_object_id: string;
  learner_id: string;
  audience: string;
  intent_id: string;
}) => post<MediaPublicationOutcome>('/activities/media-publications', body);

export const withdrawMedia = (publicationId: string, body: { reason: string; intent_id: string }) =>
  post<MediaPublicationOutcome>(
    `/activities/media-publications/${seg(publicationId)}/withdraw`,
    body,
  );
